#!/bin/bash
# Setup script for a Claude Code cloud environment (factory/CLOUD.md).
# Paste it into the environment's "Setup script" box, or load it with "Choose file". It runs as
# root on Ubuntu 24.04 before Claude Code starts, and its result is cached only when it finishes
# in about five minutes, so it installs the toolchain and nothing that has to keep running.
# The environment copy does not follow this file: paste it again after changing it.
# No secrets here: everyone who can use the environment can read it.
set -euo pipefail

# The game has no dependencies and no build, and the cloud image already has Node and Python, so
# there is nothing to install from the clone and this script never looks for it.

# agent-browser lets the factory's builder and its ui and ux reviewers click, drag and record
# the game, not only screenshot it. Agents may not install browser tools while a job runs, so
# it has to be here, in the snapshot. Its binary comes from the npm registry alone. It is not
# given a browser of its own: scripts/cloud/session-start.sh points it at the Chromium the image
# already has, which saves a 700 MB download from a host the environment would have to allow.
npm install --global agent-browser@0.43.0
agent-browser --version
echo "agent-browser ready."
