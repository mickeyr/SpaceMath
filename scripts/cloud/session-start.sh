#!/bin/bash
# SessionStart hook (.claude/settings.json) for Claude Code cloud sessions (factory/CLOUD.md).
# Hooks also run in local sessions, so it exits at once unless CLAUDE_CODE_REMOTE is "true",
# which only cloud sessions set.
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
set -euo pipefail

cd "$CLAUDE_PROJECT_DIR"

# A hook's stdout goes into Claude's context, so the install output goes to a log instead.
log=/tmp/session-start.log
# set -e does not apply on the left of ||, so && is what stops at the first failing step.
{
    # The game has no dependencies to install, so this only proves the two tools the checks and
    # the factory need are there.
    node --version && python3 --version
} > "$log" 2>&1 || {
    echo "Node or Python 3 is missing from this cloud session; the output is in $log. factory/checks.sh and the factory scripts cannot run without them: install the missing one in scripts/cloud/setup.sh and load that script into the environment again." >&2
    exit 1
}

# agent-browser (installed by scripts/cloud/setup.sh) has no browser of its own here. The
# factory's reviewers use it whenever it is on PATH, so leaving it without a browser would break
# every ui and ux review: point it at the image's Chromium, or stop and say so.
if command -v agent-browser > /dev/null; then
    chromium=$(find "${PLAYWRIGHT_BROWSERS_PATH:-/nonexistent}" -maxdepth 3 -type f -name chrome -path '*chromium-*' 2> /dev/null | sort | tail -n 1)
    if [ -z "$chromium" ]; then
        echo "agent-browser is installed but no Chromium was found under PLAYWRIGHT_BROWSERS_PATH (${PLAYWRIGHT_BROWSERS_PATH:-not set}). The factory's ui and ux reviewers would fail. Either remove the agent-browser line from scripts/cloud/setup.sh and load it into the environment again, so they fall back to Playwright, or correct the Chromium search in scripts/cloud/session-start.sh." >&2
        exit 1
    fi
    echo "export AGENT_BROWSER_EXECUTABLE_PATH=\"$chromium\"" >> "$CLAUDE_ENV_FILE"
    echo "agent-browser uses $chromium" >> "$log"
fi

echo "Toolchain ready ($log)."
