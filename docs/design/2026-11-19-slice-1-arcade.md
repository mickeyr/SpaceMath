# Slice 1: Number Line, Disk Table, Arcade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A child can play arcade mode on an iPad: pick add or subtract, solve generated problems step by step with the number line or the disk table, and earn ore that persists.

**Architecture:** Math rules are pure JS modules with no DOM (`src/*.js`), each returning new state plus a refusal reason. Views (`src/ui/*.js`) draw SVG, translate touches into rule calls, and show the reason as a message. `src/main.js` runs the arcade loop and saves progress after every solve.

**Tech Stack:** HTML, CSS, JS ES modules, SVG, Pointer Events, `localStorage`, `node --test`. No dependencies, no build step.

**Spec:** `docs/design/2026-11-19-math-game-design.md`

## Global Constraints

- Zero runtime dependencies, no build step, static files only.
- Target is iPad Safari by touch; mouse must still work.
- Touch targets at least 44×44 CSS px. Nothing depends on hover.
- Numbers are entered on the game's own keypad, never the system keyboard (no `<input>` elements).
- Double-tap zoom, pinch zoom, text selection and pull-to-refresh are off inside the play area.
- Landscape is the primary layout; portrait must not break.
- Must also fit an iPhone (down to 375 CSS px wide, portrait and landscape) for the owner's testing. Tools are SVG with a `viewBox` and scale to the available width and height; no horizontal page scroll at any size. The 44 px target rule applies at iPad size; on a phone, targets may shrink with the scale.
- First test target is a published Artifact, not a server. All asset and module paths are relative (`./src/main.js`, `./style.css`), no leading slash, no absolute URLs.
- No timer, no lose state.
- Sums never exceed 999; differences never go below 0.
- Every step is checked, never only the final answer.
- `npm test` passes with zero warnings before every commit.
- Commit messages carry no AI attribution. The bash-guard hook may block raw `git` and hand back the command to use; use what it gives.

**Deferred from the spec's wider text (later slices):** shop, story, read-aloud, worked example on request, break apart, number bonds.

## Review Focus

1. **Storage refuses writes** (Safari private mode, quota): game keeps playing, shows "Progress can't be saved on this device right now." Pinned in Task 5.
2. **Saved data is corrupt or the wrong shape:** start fresh and say so. Pinned in Task 5.
3. **Sloppy circle:** loop left open, or enclosing disks from two columns. Open loop is treated as closed; two columns bundles nothing and says why. Pinned in Tasks 3 and 4.
4. **Junk number entry:** hop of 0, empty keypad submit, more than 3 digits. Refused or impossible. Pinned in Tasks 2 and 6.
5. **Interrupted touch:** second finger lands, iPad rotates, or the system cancels the touch mid-drag. Drag is abandoned, table unchanged. Verified by hand in Task 7.

## File Structure

| File | Responsibility |
|---|---|
| `package.json` | `"type": "module"`, `"test": "node --test"` |
| `src/problems.js` | Generate problems per level; solve; count regroups |
| `src/numberline.js` | Number line rules |
| `src/disks.js` | Disk table rules |
| `src/lasso.js` | Which points a finger-drawn loop encloses |
| `src/progress.js` | Ore, streak, level changes |
| `src/store.js` | Load/save progress |
| `src/messages.js` | Refusal reason → child-facing sentence |
| `src/ui/keypad.js` | On-screen number keypad |
| `src/ui/numberline-view.js` | Number line SVG and input |
| `src/ui/disks-view.js` | Disk table SVG, circle and drag |
| `src/main.js` | Home screen, arcade loop |
| `index.html`, `style.css` | Shell, layout, touch rules |
| `tests/*.test.js`, `tests/rng.js` | Rule tests; seeded random helper |

Shared types (plain objects, never mutated):

```js
// Problem
{ a: number, b: number, op: '+' | '-' }
// Refusal
{ ok: false, reason: string, ...details }
```

Column indexes everywhere: `0` = ones, `1` = tens, `2` = hundreds.

---

### Task 1: Scaffold and problem generator

**Files:**
- Create: `package.json`, `src/problems.js`, `tests/rng.js`, `tests/problems.test.js`

**Interfaces:**
- Produces:
  - `generateProblem(level: 1|2|3|4|5, op: '+'|'-', rng: () => number = Math.random): Problem`
  - `solve(problem: Problem): number`
  - `countRegroups(problem: Problem): number` (carries for `+`, borrows for `-`)
  - `digits(n: number): [ones, tens, hundreds]`
  - `tests/rng.js`: `seeded(seed: number): () => number` (mulberry32)

Level rules (both operations; `a >= b` for `-`; `a + b <= 999` for `+`):

| Level | `a` | `b` | `countRegroups` |
|---|---|---|---|
| 1 | 10–99 | 10–99 | 0 |
| 2 | 10–99 | 10–99 | ≥ 1 |
| 3 | 100–999 | 10–999 | 0 |
| 4 | 100–999 | 10–999 | exactly 1 |
| 5 | 100–999 | 10–999 | exactly 2 |

- [ ] **Step 1: Initialise the repo and `package.json`**

```json
{ "name": "space-math", "private": true, "type": "module", "scripts": { "test": "node --test" } }
```

- [ ] **Step 2: Write the failing tests**

```js
test('countRegroups', () => {
  assert.equal(countRegroups({ a: 47, b: 38, op: '+' }), 1);
  assert.equal(countRegroups({ a: 347, b: 285, op: '+' }), 2);
  assert.equal(countRegroups({ a: 42, b: 31, op: '+' }), 0);
  assert.equal(countRegroups({ a: 52, b: 38, op: '-' }), 1);
  assert.equal(countRegroups({ a: 400, b: 123, op: '-' }), 2);
});
test('digits', () => assert.deepEqual(digits(347), [7, 4, 3]));
test('every level and operation obeys its rules', () => {
  const rng = seeded(1);
  for (const op of ['+', '-']) for (const level of [1, 2, 3, 4, 5]) for (let i = 0; i < 300; i++) {
    const p = generateProblem(level, op, rng);
    // assert a/b ranges and countRegroups per the table above
    assert.ok(solve(p) >= 0 && solve(p) <= 999);
  }
});
test('rejects unknown level or operation', () => {
  assert.throws(() => generateProblem(6, '+'), RangeError);
  assert.throws(() => generateProblem(1, '*'), RangeError);
});
```

- [ ] **Step 3: Run `npm test`.** Expected: FAIL, module not found.
- [ ] **Step 4: Implement `src/problems.js`.** Generator draws `a` and `b` in range and redraws until the table's rule holds.
- [ ] **Step 5: Run `npm test`.** Expected: PASS.
- [ ] **Step 6: Commit** `feat: problem generator with five difficulty levels`

---

### Task 2: Number line rules

**Files:**
- Create: `src/numberline.js`, `tests/numberline.test.js`

**Interfaces:**
- Consumes: `solve` from Task 1.
- Produces:
  - `newLine(problem): Line` where `Line = { problem, at: number, hops: { size, from, to }[] }`, `at` starts at `problem.a`
  - `isHopSize(n): boolean` — true for integers 1–9, 10–90 in tens, 100–900 in hundreds
  - `tryHop(line, size, landing): { ok: true, line: Line } | Refusal`
  - `isDone(line): boolean` — `line.at === solve(line.problem)`

`tryHop` checks in this order; `size` is always positive, direction comes from `op`:

| Reason | When |
|---|---|
| `bad-size` | not a positive integer |
| `mixed-places` | positive integer but `!isHopSize(size)` |
| `overshoot` | hop would pass the answer |
| `wrong-landing` | `landing` is not `at ± size`; refusal includes `at` and `size` |

- [ ] **Step 1: Write the failing tests**

```js
const p = { a: 47, b: 38, op: '+' };
test('tens then ones', () => {
  let r = tryHop(newLine(p), 30, 77); assert.ok(r.ok);
  r = tryHop(r.line, 8, 85); assert.ok(r.ok);
  assert.ok(isDone(r.line));
  assert.deepEqual(r.line.hops, [{ size: 30, from: 47, to: 77 }, { size: 8, from: 77, to: 85 }]);
});
test('other valid path: +3 +30 +5', () => { /* lands 50, 80, 85, done */ });
test('whole second number in one hop is refused', () =>
  assert.equal(tryHop(newLine(p), 38, 85).reason, 'mixed-places'));
test('wrong landing', () =>
  assert.deepEqual(tryHop(newLine(p), 30, 78), { ok: false, reason: 'wrong-landing', at: 47, size: 30 }));
test('overshoot', () => assert.equal(tryHop(newLine(p), 40, 87).reason, 'overshoot'));
test('junk sizes', () => { for (const s of [0, -10, 2.5, NaN]) assert.equal(tryHop(newLine(p), s, 47).reason, 'bad-size'); });
test('subtraction hops backward', () => {
  let r = tryHop(newLine({ a: 52, b: 38, op: '-' }), 30, 22); assert.ok(r.ok);
  r = tryHop(r.line, 8, 14); assert.ok(isDone(r.line));
});
test('refusal leaves the line unchanged', () => { /* same object contents after a refusal */ });
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `src/numberline.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: number line step checker`

---

### Task 3: Disk table rules

**Files:**
- Create: `src/disks.js`, `tests/disks.test.js`

**Interfaces:**
- Consumes: `solve`, `digits` from Task 1.
- Produces:

```js
// Table
{ problem, phase: 'build-a' | 'build-b' | 'work' | 'done',
  rowA: [o, t, h], rowB: [o, t, h],   // disks placed while building
  cols: [o, t, h],                    // disks on the table in 'work'
  taken: [o, t, h] }                  // subtraction: disks removed so far
newTable(problem): Table
addDisk(table, col): Result           // build phases, current row
removeDisk(table, col): Result        // build phases, current row
confirmBuild(table): Result
bundle(table, cols: number[], dropCol): Result   // cols = column of each circled disk
unbundle(table, col, dropCol): Result
takeDisk(table, col): Result          // subtraction only
submitTotal(table, n): Result
// Result = { ok: true, table } | Refusal
```

Phase flow: addition `build-a → build-b → work → done`; subtraction `build-a → work → done` (he never builds `b`). Entering `work`: `cols = rowA + rowB` for addition, `cols = rowA` for subtraction.

| Function | Reason | When |
|---|---|---|
| any | `wrong-phase` | called in a phase it doesn't belong to |
| `addDisk` | `column-full` | row already has 9 in that column |
| `removeDisk` | `nothing-there` | row has 0 in that column |
| `confirmBuild` | `wrong-build` + `col`, `want` | row differs from the number's digits; reports highest differing column |
| `bundle` | `mixed-columns` | circled disks span more than one column |
| `bundle` | `not-ten` + `count` | circled count ≠ 10 |
| `bundle` | `wrong-column` | `dropCol !== col + 1`, or col is hundreds |
| `unbundle` | `nothing-there` | `cols[col] === 0` |
| `unbundle` | `wrong-column` | `dropCol !== col - 1` |
| `takeDisk` | `took-enough` | `taken[col]` already equals `b`'s digit |
| `takeDisk` | `nothing-there` | `cols[col] === 0` |
| `submitTotal` | `regroup-first` | addition and some column ≥ 10 |
| `submitTotal` | `take-first` | subtraction and `taken` ≠ digits of `b` |
| `submitTotal` | `wrong-total` | `n !== solve(problem)` |

- [ ] **Step 1: Write the failing tests**

```js
// helper in test file: build(table, n) taps addDisk per digit then confirmBuild
test('47 + 38 end to end', () => {
  let t = build(build(newTable({ a: 47, b: 38, op: '+' }), 47), 38);
  assert.equal(t.phase, 'work'); assert.deepEqual(t.cols, [15, 7, 0]);
  assert.equal(submitTotal(t, 85).reason, 'regroup-first');
  t = bundle(t, Array(10).fill(0), 1).table; assert.deepEqual(t.cols, [5, 8, 0]);
  assert.equal(submitTotal(t, 84).reason, 'wrong-total');
  assert.equal(submitTotal(t, 85).table.phase, 'done');
});
test('347 + 285 needs both trades', () => { /* cols [12,12,5] → [2,3,6], total 632 */ });
test('circle of nine', () => assert.deepEqual(bundle(t15, Array(9).fill(0), 1), { ok: false, reason: 'not-ten', count: 9 }));
test('circle across two columns', () => assert.equal(bundle(t15, [0,0,0,0,0,1,1,1,1,1], 1).reason, 'mixed-columns'));
test('dropped in wrong column', () => assert.equal(bundle(t15, Array(10).fill(0), 2).reason, 'wrong-column'));
test('wrong build names the column', () => { /* build 46 for 47 → { reason:'wrong-build', col:0, want:7 } */ });
test('52 - 38 end to end', () => {
  let t = build(newTable({ a: 52, b: 38, op: '-' }), 52);
  assert.equal(t.phase, 'work');
  t = unbundle(t, 1, 0).table; assert.deepEqual(t.cols, [12, 4, 0]);
  // takeDisk ×8 on col 0, ×3 on col 1 → cols [4,1,0]
  assert.equal(takeDisk(t, 0).reason, 'took-enough');
  assert.equal(submitTotal(t, 14).table.phase, 'done');
});
test('total before taking away', () => { /* reason 'take-first' */ });
test('400 - 123 breaks a hundred then a ten', () => { /* cols [0,0,4] → [10,9,3] → [7,7,2], total 277 */ });
test('refusals leave the table unchanged', () => {});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `src/disks.js`.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: disk table step checker with trades in both directions`

---

### Task 4: Circle detection

**Files:**
- Create: `src/lasso.js`, `tests/lasso.test.js`

**Interfaces:**
- Produces: `enclosed(points: { id, x, y }[], path: { x, y }[]): id[]` — ids of points inside the path, treating the path as closed from last point back to first. Paths with fewer than 3 points enclose nothing.

- [ ] **Step 1: Write the failing tests**

```js
const square = [{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}];
test('inside and outside', () =>
  assert.deepEqual(enclosed([{id:'in',x:5,y:5},{id:'out',x:15,y:5}], square), ['in']));
test('open loop is closed for him', () => { /* same square without returning to start still encloses 'in' */ });
test('C-shaped path does not catch a point in its mouth', () => {});
test('a tap or a line encloses nothing', () => {
  assert.deepEqual(enclosed([{id:'a',x:5,y:5}], [{x:5,y:5}]), []);
  assert.deepEqual(enclosed([{id:'a',x:5,y:5}], [{x:0,y:5},{x:10,y:5}]), []);
});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement with ray casting (even-odd rule).**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: detect which disks a drawn circle encloses`

---

### Task 5: Progress and saving

**Files:**
- Create: `src/progress.js`, `src/store.js`, `tests/progress.test.js`, `tests/store.test.js`

**Interfaces:**
- Produces:
  - `FRESH = { version: 1, ore: 0, level: 1, streak: 0, slips: 0 }`
  - `recordSolve(progress, { firstTry: boolean }): { progress, earned: number }`
  - `setLevel(progress, level): progress` (resets `streak` and `slips`)
  - `KEY = 'space-math-v1'`
  - `load(storage): { progress, status: 'new' | 'loaded' | 'recovered' }`
  - `save(storage, progress): boolean` (false when the write throws)

`recordSolve` rules (`firstTry` means no refused step during that problem):
- Ore earned: `10`, plus `2 × min(streak after this solve, 5)` when `firstTry`.
- `firstTry`: `streak + 1`, `slips = 0`; when the new streak is a multiple of 3, `level + 1` (max 5).
- not `firstTry`: `streak = 0`, `slips + 1`; when `slips` reaches 2, `level − 1` (min 1) and `slips = 0`.

`load` returns `recovered` with `FRESH` when the stored text does not parse, or any field is missing, non-integer, negative, or `level` is outside 1–5.

- [ ] **Step 1: Write the failing tests**

```js
test('first-try solve earns 12 and starts a streak', () =>
  assert.deepEqual(recordSolve(FRESH, { firstTry: true }),
    { progress: { version: 1, ore: 12, level: 1, streak: 1, slips: 0 }, earned: 12 }));
test('third first-try in a row levels up', () => {});
test('streak bonus caps at 10', () => { /* streak 7 → earned 20 */ });
test('slip earns 10 and breaks the streak', () => {});
test('two slips in a row level down, never below 1', () => {});
test('level never passes 5', () => {});
// store: fake storage = { getItem, setItem } over a Map
test('nothing saved → new', () => assert.deepEqual(load(fake()), { progress: FRESH, status: 'new' }));
test('round trip', () => {});
test('garbage text → recovered', () => assert.equal(load(fake('{nope')).status, 'recovered'));
test('wrong shape → recovered', () => { for (const bad of ['{}', '{"version":1,"ore":-5,"level":1,"streak":0,"slips":0}', '{"version":1,"ore":1,"level":9,"streak":0,"slips":0}', 'null']) assert.equal(load(fake(bad)).status, 'recovered'); });
test('storage that throws on write → save returns false', () => {});
test('storage that throws on read → recovered', () => {});
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement both modules.**
- [ ] **Step 4: Run `npm test`.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: ore, streaks, level changes and saved progress`

---

### Task 6: Shell, keypad, number line view, arcade loop

**Files:**
- Create: `index.html`, `style.css`, `src/messages.js`, `src/ui/keypad.js`, `src/ui/numberline-view.js`, `src/main.js`, `tests/messages.test.js`

**Interfaces:**
- Consumes: Tasks 1, 2, 5.
- Produces:
  - `say(refusal): string` in `src/messages.js`
  - `createKeypad({ onSubmit: (n: number) => void, maxDigits = 3 }): HTMLElement`
  - `mountNumberLine(el, problem, { onSolved: ({ firstTry }) => void }): () => void` (returns unmount)
  - Tool registry in `main.js`: `{ numberline: mountNumberLine }`; Task 7 adds `disks`.

Message copy (exact):

| Reason | Sentence |
|---|---|
| `bad-size` | Pick a hop bigger than zero. |
| `mixed-places` | That hop mixes tens and ones. Hop the tens, then the ones. |
| `overshoot` | That hop goes too far. Try a smaller one. |
| `wrong-landing` | Not quite. Start at {at} and hop {size}. Where do you land? |
| `column-full` | That column is full for this number. |
| `nothing-there` | No disks there. |
| `wrong-build` | Check the {ones\|tens\|hundreds} column. It needs {want}. |
| `mixed-columns` | Circle disks from one column only. |
| `not-ten` | You circled {count}. Circle exactly 10. |
| `wrong-column` | Drag it one column over. |
| `took-enough` | You already took enough from this column. |
| `regroup-first` | A column has 10 or more. Circle 10 and trade them first. |
| `take-first` | Take away {b} before you count. |
| `wrong-total` | Count the disks again. |

Screens:
- **Home:** ore count; choose `+` or `−`; choose tool; choose starting level 1–5 (calls `setLevel`); Start. If `load` status is `recovered`: "Couldn't read your saved game. Starting fresh."
- **Play:** problem text, ore count, the tool, message line, Home button. On solve: show ore earned, `save`, next problem at the current level. If `save` returns false: "Progress can't be saved on this device right now."

Number line view:
- SVG line from `a` to the answer with padding at both ends; position is linear in value; rescales per problem.
- Buttons `±100`, `±10`, `±1` (sign shown per operation) and `Custom`. A preset creates a pending hop of that size; `Custom` asks the keypad for the size first. The keypad then asks where the hop lands. Completed hops are drawn as labelled arcs.
- Any refusal sets `firstTry` false and shows `say(refusal)`.
- Keypad: digits, backspace, submit. Submit is disabled while empty; digits beyond `maxDigits` are ignored.

Touch rules: viewport `width=device-width, initial-scale=1, viewport-fit=cover`; on the play area `touch-action: none`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`; on `html, body` `overscroll-behavior: none`; `gesturestart` default prevented. All buttons at least 44×44 CSS px; keypad keys at least 64×64.

- [ ] **Step 1: Write the failing test**

```js
test('every refusal reason has a sentence', () => {
  for (const reason of [/* all 14 reasons above */]) assert.ok(say({ ok: false, reason, at: 47, size: 30, col: 0, want: 7, count: 9, b: 38 }).length > 0);
});
test('fills in the numbers', () =>
  assert.equal(say({ ok: false, reason: 'wrong-landing', at: 47, size: 30 }), 'Not quite. Start at 47 and hop 30. Where do you land?'));
test('unknown reason throws', () => assert.throws(() => say({ ok: false, reason: 'nope' })));
```

- [ ] **Step 2: Run `npm test`.** Expected: FAIL.
- [ ] **Step 3: Implement `messages.js`; run `npm test`.** Expected: PASS.
- [ ] **Step 4: Build the shell, keypad, number line view and arcade loop.**
- [ ] **Step 5: Verify by playing.** Serve with `python -m http.server 8000`, open at tablet size (1024×768). Check each:
  - `47 + 38`-style problem: `+10` three times then custom `8`, typing each landing → solved, ore rises by 12.
  - Custom hop of the whole second number → "That hop mixes tens and ones…", nothing drawn.
  - Wrong landing → message names the start and the hop; retry works; ore earned is 10.
  - Subtraction problem hops leftward.
  - Reload the page → ore still there.
  - Three first-try solves → next problem is a level harder.
  - Browser console shows no errors or warnings.
- [ ] **Step 6: Commit** `feat: arcade mode playable with the number line`

---

### Task 7: Disk table view

**Files:**
- Create: `src/ui/disks-view.js`
- Modify: `src/main.js` (add `disks` to the tool registry), `style.css`

**Interfaces:**
- Consumes: Tasks 3, 4, `say`, `createKeypad`.
- Produces: `mountDiskTable(el, problem, { onSolved: ({ firstTry }) => void }): () => void`

Behaviour:
- Three columns labelled 100s, 10s, 1s. Each column fits 19 disks (two rows of ten) at 44 px or larger.
- **Build phases:** tap a column adds a disk to the current row; tap a disk removes it; a "Built it" button calls `confirmBuild`. The number being built is shown.
- **Work, addition:** a finger drag that starts on empty table draws a visible loop. On lift, `enclosed` picks the disks. Fewer than one disk enclosed: nothing happens. Otherwise the circled disks highlight as a group; dragging the group and dropping it on a column calls `bundle` with each disk's column and the drop column. On refusal the group returns and un-highlights.
- **Work, subtraction:** tap a disk calls `takeDisk` (disk fades out, a "taken" tally per column shows progress toward `b`'s digit). Dragging a disk onto another column calls `unbundle`; on success it splits into ten.
- A touch that moves less than 10 px is a tap; more is a drag.
- `pointercancel`, or a second pointer going down, abandons the drag or loop with no rule call.
- "Count it" button opens the keypad for `submitTotal`.
- Any refusal sets `firstTry` false and shows `say(refusal)`.

- [ ] **Step 1: Build the view and register it.**
- [ ] **Step 2: Verify by playing** at tablet size with touch emulation. Check each:
  - Addition with a trade: build both numbers, circle ten ones, drag to tens → one new ten disk, ten ones gone; enter total → solved.
  - Circle nine → "You circled 9. Circle exactly 10."
  - Circle across two columns → "Circle disks from one column only."
  - Drop the group on the wrong column → it returns, message shows.
  - "Count it" before trading → "A column has 10 or more…"
  - Wrong build → message names the column.
  - Subtraction with a borrow: drag a ten onto ones → ten ones appear; tap to take away; total → solved.
  - Level 5 problem: both trades work, 19 disks fit in a column.
  - Start a loop, put a second finger down → loop vanishes, table unchanged.
  - Rotate to portrait mid-problem → layout still usable, state kept.
  - Console shows no errors or warnings.
- [ ] **Step 3: Run `npm test`.** Expected: PASS.
- [ ] **Step 4: Commit** `feat: disk table with circle-and-drag trades`

---

### Task 8: Publish as Artifact, hands-on check

Done by the coordinating session, not a subagent.

**Files:**
- Modify: whatever the check turns up.

- [ ] **Step 1: Check phone sizes locally.** Serve with `python -m http.server 8000`; at 375×812 and 812×375, and at 1024×768, both tools are fully visible with no horizontal scroll.
- [ ] **Step 2: Publish.** `index.html` as the page, `style.css` and every `src/**/*.js` as supporting files at the same relative paths.
- [ ] **Step 3: Owner plays it by finger on an iPhone.** Repeat the Task 6 and Task 7 checklists. Also: double-tap in the play area does not zoom; pulling down does not refresh; long-press does not select text or open a callout; no system keyboard ever appears.
- [ ] **Step 4: Fix what fails; `npm test`; commit; republish.**
- [ ] **Step 5: Later, on the iPad, hand it to the player.** Note what he does unprompted, where he stalls, what he asks for. That steers slice 2.

Progress saved in the Artifact lives under the Artifact's address and will not carry to the final hosted address.
