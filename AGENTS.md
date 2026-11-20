# Space Math

A single-page browser game for practising second-grade addition and
subtraction. Static files, no build step, no dependencies. Game rules are in
`src/*.js`, views in `src/ui/`, styles in `style.css`, tests in `tests/`.

The game's design is `docs/design/2026-11-19-math-game-design.md`: who it is
for, its goals and anti-goals, and how each tool and mode should behave. Read
it before changing what the game does.

## Setup

A fresh checkout needs nothing installed beyond Node (for the tests) and
Python 3 (to serve the files). There are no dependencies and no env files.

## Dev server

`python3 -m http.server <port> --bind 127.0.0.1` from the repo root, then open
`http://127.0.0.1:<port>/`. The page talks to no service, so there is no
separate canned preview: progress is kept in the browser's localStorage.

## Validation

`bash factory/checks.sh`, which runs `node --test "tests/*.test.js"`. There is
no lint, typecheck or build.

## Software factory

`/factory run` builds every open GitHub issue labeled `factory` through
intake → spec → build → gate → review → approve, one PR per issue. State is in
`factory/jobs/` (gitignored); `factory/bin/job` is its only writer. Checks:
`factory/checks.sh`, run by the gate (`factory/bin/gate <job-id>`), which then
runs the integration tests for the branch's changed integration test files
(`integration.paths` and `integration.command` in `factory/config.json`; one
command for every platform, or one each for `linux`, `macos` and `windows`). Dashboard: `python3 -m http.server 8000 --bind 127.0.0.1 --directory factory`,
then open http://127.0.0.1:8000/dashboard.html. Tests of the factory itself:
`python3 -m unittest discover -s factory/tests`.

Each job works in its own git worktree, a full checkout of the repo at
`.worktrees/<job-id>` (gitignored). A tool run from the repo root that doesn't
read `.gitignore` sees those copies too; exclude `.worktrees/` in its config.

The factory and its agents reach GitHub only through `gh api` on REST paths,
because Claude Code cloud sessions refuse GraphQL. With
`FACTORY_STATE_BRANCH=factory-state` set, every save also publishes the job's
`job.json` and `*.md` files to that branch; follow a factory running elsewhere
with `FACTORY_STATE_BRANCH=factory-state factory/bin/store serve` and
http://127.0.0.1:8001/dashboard.html.
