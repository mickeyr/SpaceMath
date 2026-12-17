# Space Math

A single-page browser game for practicing second-grade addition and subtraction up to 999 using step-by-step school methods inside a space-exploration world. Built touch-first for iPad Safari, and also playable with a mouse, physical keyboard, or switch controls. Static files only — zero runtime dependencies, no build step, and no backend.

**Play online:** [https://spacemath.mroberts.dev/](https://spacemath.mroberts.dev/)

![Space Math start screen](docs/screenshots/start.png)

## Math Methods

Space Math checks every intermediate step rather than acting as a decorated answer box. Players see a problem first and choose a method that fits it:

- **Open number line** — Place-value hops for counting on, counting back, counting up to subtract, benchmark hops, and compensation.
- **Place value disks** — Interactive `100s` / `10s` / `1s` chart with touch lasso bundling (circle 10 disks and drag left to trade up), unbundling/borrowing, keyboard/switch controls, and vertical written form mirrored alongside.
- **Break apart** — Step-by-step place-value decomposition tree, including regrouping/renaming in subtraction.
- **Number bond** — Mental-math strategies for making the next ten (addition) and taking from a ten (subtraction).

![Place value disks gameplay](docs/screenshots/gameplay.png)

## Features & Space World

- **Story & 9 destinations** — Follow a mystery signal across real places with verified NASA/ESA facts (**Moon**, **Mars**, **Psyche**, **Europa**, **Titan**, **Pluto**, **Proxima Centauri b**, **TRAPPIST-1e**) out to the imagined **Andromeda Dream**.
- **Gather-and-build loop** — Mine **Iron**, **Ice**, and **Methane** by solving problems; construct base modules (**Landing pad**, **Habitat dome**, **Mine**); unlock 5 ship classes (**Scout**, **Hauler**, **Cruiser**, **Starship**, **Mega ship**); and collect space suits and alien helpers.
- **Practice mode** — Drill a specific operation, tool, and reached topic at any time.
- **Curriculum & grown-up tools** — Aligned with Eureka Math² Grade 2 (Modules 1, 2, and 4) and Common Core standards `2.NBT.B.5` and `2.NBT.B.7`. Includes guided tutorial lessons, **Show me how** replays, and a **For grown-ups** page with method explanations, links to Eureka Math / Illustrative Mathematics / Khan Academy resources, and module/topic controls.
- **Accessibility & polish** — Built-in speech synthesis speaker buttons, optional Web Audio sound effects with a quick mute toggle, `prefers-reduced-motion` support, and full keyboard/switch navigation.

![Space Math mission screen](docs/screenshots/mission.png)

## Running Locally

A checkout requires only **Python 3** (to serve static files) and **Node.js 24+** (to run the test suite) — no `npm install` or build step is needed.

```bash
python3 -m http.server 8090 --bind 127.0.0.1
```

Or with [mise](https://mise.jdx.dev/):

```bash
mise run dev
```

Then open `http://127.0.0.1:8090/` in your browser.

> **Notes:**
> - ES modules require an HTTP server (opening `index.html` via `file://` will not load modules).
> - Saved progress is stored in browser `localStorage` and belongs to the exact origin (`scheme://host:port`).

## Testing

```bash
node --test "tests/*.test.js"
```

Or run the project check script:

```bash
bash factory/checks.sh
# or: mise run check
```

## Deployment (Docker)

Docker with the Compose plugin builds a small `nginx` image serving only `index.html`, `style.css`, and `src/` with content-hashed immutable asset paths (`Dockerfile`, `nginx.conf`). The app makes zero external network requests.

```bash
docker compose up -d --build
# Serves at http://<host>:8080/ (override port with SPACE_MATH_PORT=9000)

docker compose down
```

Or with mise: `mise run deploy:up` and `mise run deploy:down`.

## Project Structure

- `index.html`, `style.css` — App shell and responsive styles
- `src/` — Pure game rules, math step checkers, curriculum data, and state (`*.js`)
- `src/ui/` — SVG/DOM views for each tool, keypad, space scenes, and map
- `tests/` — Node built-in test suite (`node --test`)
- `docs/` — Design docs, curriculum research, and screenshots
- `Dockerfile`, `docker-compose.yml`, `nginx.conf` — Production static container setup
