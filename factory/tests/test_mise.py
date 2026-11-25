"""Tests for mise.toml at the repo root. They read the file and need no mise. Run from the repo root:

  python3 -m unittest discover -s factory/tests -v
"""

import subprocess
import tomllib
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TASKS = ["dev", "check", "test:factory", "dashboard:start", "dashboard:stop", "dashboard:follow",
         "deploy:up", "deploy:down"]


class MiseTest(unittest.TestCase):
    def setUp(self):
        self.mise = tomllib.loads((ROOT / "mise.toml").read_text())
        self.tasks = self.mise["tasks"]

    def test_pins_node_from_ci_and_a_python_3(self):
        self.assertEqual(self.mise["tools"]["node"], "24")
        self.assertTrue(self.mise["tools"]["python"].startswith("3."))

    def test_every_task_exists_with_a_description(self):
        for name in TASKS:
            with self.subTest(task=name):
                self.assertIn(name, self.tasks)
                self.assertTrue(self.tasks[name].get("description", "").strip())

    def test_tasks_run_the_documented_commands(self):
        self.assertEqual(self.tasks["check"]["run"], "bash factory/checks.sh")
        self.assertEqual(self.tasks["test:factory"]["run"], "python3 -m unittest discover -s factory/tests")
        self.assertIn("scripts/dashboard start", self.tasks["dashboard:start"]["run"])
        self.assertIn("scripts/dashboard stop", self.tasks["dashboard:stop"]["run"])

    def test_no_task_sets_dir(self):
        """Without dir a task runs from its own checkout's root, so a worktree's tasks use the worktree."""
        for name, task in self.tasks.items():
            with self.subTest(task=name):
                self.assertNotIn("dir", task)

    def test_the_dashboard_state_is_ignored(self):
        ignored = subprocess.run(["git", "check-ignore", "-q", ".run/dashboard.pid"], cwd=ROOT)
        self.assertEqual(ignored.returncode, 0)


if __name__ == "__main__":
    unittest.main()
