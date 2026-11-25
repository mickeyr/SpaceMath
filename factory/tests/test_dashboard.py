"""Tests for scripts/dashboard, the background start and stop behind `mise run dashboard:start`
and `dashboard:stop`. Run from the repo root:

  python3 -m unittest discover -s factory/tests -v

Each test runs a copy of the script in a temporary folder laid out like the repo, with a stub
factory/dashboard.html, on a free port given through PORT, so the real .run/ and port 8000 are
never touched.
"""

import http.client
import os
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STUB = b"<!doctype html><title>stub dashboard</title>\n"


@unittest.skipIf(os.name == "nt", "scripts/dashboard is POSIX only")
class DashboardTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        (self.root / "scripts").mkdir()
        (self.root / "factory" / "bin").mkdir(parents=True)
        shutil.copy2(ROOT / "scripts" / "dashboard", self.root / "scripts" / "dashboard")
        shutil.copy2(ROOT / "factory" / "bin" / "portable.py", self.root / "factory" / "bin" / "portable.py")
        (self.root / "factory" / "dashboard.html").write_bytes(STUB)
        self.pidfile = self.root / ".run" / "dashboard.pid"
        self.port = self.free_port()
        self.addCleanup(self.kill_recorded)

    def kill_recorded(self):
        """Stop any server a test left behind, even when the test failed."""
        if not self.pidfile.exists():
            return
        pid = int(self.pidfile.read_text().split()[0])
        if str(self.root / "factory") in self.command(pid):
            os.kill(pid, signal.SIGKILL)

    def free_port(self):
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            return s.getsockname()[1]

    def dashboard(self, command, port=None):
        env = {**os.environ, "PORT": str(self.port if port is None else port)}
        return subprocess.run([sys.executable, str(self.root / "scripts" / "dashboard"), command], env=env,
                              stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=30)

    def command(self, pid):
        return subprocess.run(["ps", "-ww", "-o", "command=", "-p", str(pid)], capture_output=True, text=True).stdout

    def alive(self, pid):
        return "http.server" in self.command(pid)

    def recorded_pid(self):
        return int(self.pidfile.read_text().split()[0])

    def get(self, path):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        try:
            conn.request("GET", path)
            res = conn.getresponse()
            return res.status, res.read()
        finally:
            conn.close()

    def test_start_twice_then_stop_twice(self):
        url = f"http://127.0.0.1:{self.port}/dashboard.html"

        first = self.dashboard("start")
        self.assertEqual(first.returncode, 0, first.stderr)
        self.assertIn(url, first.stdout)
        self.assertEqual(self.get("/dashboard.html"), (200, STUB))
        self.assertTrue(self.pidfile.exists())
        pid = self.recorded_pid()
        self.assertEqual(self.pidfile.read_text().split(), [str(pid), str(self.port)])
        self.assertNotEqual(os.getsid(pid), os.getsid(0), "the server should be in a session of its own")

        again = self.dashboard("start")
        self.assertEqual(again.returncode, 0, again.stderr)
        self.assertIn("already running", again.stdout)
        self.assertIn(url, again.stdout)
        self.assertEqual(self.recorded_pid(), pid)

        stopped = self.dashboard("stop")
        self.assertEqual(stopped.returncode, 0, stopped.stderr)
        self.assertIn("stopped", stopped.stdout)
        self.assertFalse(self.alive(pid))
        self.assertFalse(self.pidfile.exists())
        with self.assertRaises(ConnectionRefusedError):
            socket.create_connection(("127.0.0.1", self.port), timeout=5).close()

        not_running = self.dashboard("stop")
        self.assertEqual(not_running.returncode, 0, not_running.stderr)
        self.assertIn("not running", not_running.stdout)

    def test_start_on_a_port_in_use_fails_and_records_nothing(self):
        with socket.socket() as held:
            held.bind(("127.0.0.1", self.port))
            held.listen()
            result = self.dashboard("start")
        self.assertEqual(result.returncode, 1)
        self.assertIn(f"Port {self.port}", result.stderr)
        self.assertIn("in use", result.stderr)
        self.assertFalse(self.pidfile.exists())

    def test_stop_leaves_an_unrelated_process_alone(self):
        other = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
        self.addCleanup(other.wait)
        self.addCleanup(other.kill)
        self.pidfile.parent.mkdir()
        self.pidfile.write_text(f"{other.pid}\n{self.port}\n")

        result = self.dashboard("stop")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("not running", result.stdout)
        time.sleep(0.2)
        self.assertIsNone(other.poll(), "stop signalled a process that is not the dashboard")
        self.assertFalse(self.pidfile.exists())

    def test_start_refuses_a_port_that_is_not_a_number(self):
        result = self.dashboard("start", port="80x")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("'80x'", result.stderr)
        self.assertFalse(self.pidfile.exists())


if __name__ == "__main__":
    unittest.main()
