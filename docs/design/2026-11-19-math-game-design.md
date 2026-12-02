# Space Math Game — Design

Date: 2026-11-19

## Intent

A browser game that gives a 2nd grader practice adding and subtracting up to
three digits, using the same "show how you know" methods his school teaches.
He already knows the methods; worksheets are dull. The game makes him do each
method by hand, step by step, inside a space setting he cares about.

Player: one child, age ~7, likes video games (block-building, gather-and-build
loops) and knows a lot about space.

## Goals

- He works each method himself; the game checks every step, not only the final
  answer, so a mistake is caught where it happens.
- Two modes sharing one world: an arcade mode (problem streaks for rewards)
  and a story mode (solve problems to advance a mission).
- Three-digit problems with regrouping from day one.
- Playable by him after the first build slice.

## Non-goals

- Multiplication, division, fractions, word-problem parsing.
- Accounts, multiple player profiles, server, sync between devices.
- Teaching the methods from scratch (long tutorials).
- Parent dashboard or progress reports.

## Anti-goals

- Answer-box-with-decoration: if he can type the final answer without doing
  the method, the game has failed.
- Time pressure or lose states that punish careful work.
- Wrong space facts. He will notice.
- A copy of any existing game's name, characters, or look. Setting is original.

## Constraints

- Runs in a browser. Target device is an iPad (Safari), played by touch.
  Mouse on a laptop must still work, mainly for development.
  - Touch targets at least 44×44 points, sized for a child's finger. Nothing
    depends on hover.
  - Numbers are entered on the game's own on-screen keypad, not the system
    keyboard, which would cover half the screen. *(My call.)*
    - A hardware keyboard's digits, Backspace and Enter type into that keypad
      too.
  - Double-tap zoom, pinch zoom, text selection and pull-to-refresh are
    switched off inside the play area so stray gestures don't interrupt him,
    except that pinch zoom is let through while the page is already zoomed
    in, so he can always pinch back to normal size.
  - Layout works in landscape and portrait. *(My call: landscape is the
    primary layout.)*
  - Every slice is checked on the real iPad before it counts as done.
- Static files only. No backend.
- Zero runtime dependencies, no build step.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Plain HTML + CSS + JS modules, tools drawn in SVG, `localStorage` for progress | No sprite animation or physics; clean and blocky rather than commercial-game polish |
| B | Phaser game engine on canvas | Most game-like, but text, buttons, typed input and read-aloud fight the canvas; needs build step, art assets, large dependency |
| C | Svelte/React + Vite | Component model, but a build pipeline and dependencies for ~6 screens |

Chosen A: all four tools are diagrams with tap targets, which SVG fits
directly. Agreed that a move to Phaser is possible later if the game needs
more visual punch; keeping the math rules separate from drawing (below) keeps
that door open.

## The math core

Pure functions, no DOM, covered by tests (`node --test`, no test framework).

- **Problem generator.** Input: difficulty level and operation. Output: two
  operands and the operation. Sums never exceed 999; differences never go
  below 0.

  | Level | Problems |
  |---|---|
  | 1 | 2-digit, no regrouping |
  | 2 | 2-digit, with regrouping |
  | 3 | 3-digit, no regrouping |
  | 4 | 3-digit, one regroup |
  | 5 | 3-digit, two regroups |

  Starting level is selectable. Level rises after a run of correct problems
  and drops after repeated misses (exact thresholds: builder's call).

- **Step checker per method.** Given the problem and the steps taken so far,
  says whether the latest step is valid and whether the problem is complete.
  Any mathematically valid path is accepted, not one canonical path.

## The four tools

Each tool is a screen component that takes a problem and reports "solved".
Modes do not know which tool is in use.

### Number line (slice 1)

- Line starts at the first number. He adds hops with `+100`, `+10`, `+1` or a
  custom amount, and types where each hop lands.
- Any valid path counts: `47 +30 +8`, or `47 +3 +30 +5`.
- A hop must be one place-value chunk: some hundreds (`+200`), some tens
  (`+30`), or 1–9 ones (`+8`). A hop mixing places (`+38`) is refused with a
  nudge to split it, otherwise one hop of the whole second number would turn
  the tool into an answer box. *(My call.)*
- A wrong landing number is flagged on that hop; he retries it.
- Subtraction: hops go backward from the first number. *(My call. Counting up
  from the smaller number is a later option.)*
- Big jumps are the norm: `87 − 23` is `−20` then `−3`.
- He may jump past the answer and come back: `73 − 47` is `−50` then `+3`.
  A Hop button beside the typed number shows the next hop's direction with
  an arrow (`Hop →` or `← Hop`) and switches it at any time, in either
  operation. A gold arrow on the line rises from where he is and curves the
  way the next hop goes, so a tap visibly turns it around. When the direction
  points away from the answer, or he has hopped past it, the Hop button is
  ringed and, outside a lesson, the message line says why. It is advice, never
  a refusal: every hop is still allowed.
  Hops must stay between 0 and 999.
- Line rescales to fit the problem.

```
47 + 38 = ?
      +30            +8
   ╭────────╮    ╭────────╮
───●────────●────●────────●───
   47       77            [ ? ]
 [ +100 ] [ +10 ] [ +1 ] [ custom hop ]
```

### Disk table (slice 1)

- Columns for 100s, 10s, 1s. Tap a column to drop a disk; tap a disk to
  remove it.
- Addition: he builds the first number, then the second. The game confirms
  each is built right. Then he regroups the way he does on paper: when a
  column holds 10 or more, he draws a circle around ten disks with his finger,
  then drags the circled group into the next column, where it becomes one
  disk. Same for 1s → 10s and 10s → 100s. The game does not regroup for him.
  He then enters the total.
  - A circle around any number other than ten does not bundle; the game says
    how many he circled. *(My call.)*
  - Dropping the group anywhere but the next column up sends it back.
    *(My call.)*
- Subtraction: he builds the first number only, then removes disks for the
  second. When a column has too few, he drags one disk from the next column
  up into it, where it splits into ten disks. *(Agreed.)*
  - Where disks are drawn smaller than a 44-point touch target, a press
    anywhere in a column counts as a press on one of its disks, to tap away
    or drag up, because in taking away every disk in a column is the same.
    Once he has taken away all he needs and the keypad is open, a press in
    the blank space beside the drawing does nothing. *(My call.)*
  - Once he has taken away every disk he needs, the line beside the table
    says "Now tap Count it." instead of what to take away. A keyboard or
    switch press that takes the last disk says so after the counts.
- Where the disks are drawn too small for a bold "100" at 14px to fit inside
  one, no disk shows its number; the column heading and the disk's colour
  still tell its value. *(Agreed.)*
- On an upright phone 450–600px tall, Count it leaves the keypad closed while
  a column still holds 10 or more, or while taking away is not finished, so
  the table keeps its room. The message says why, and the keypad opens by
  itself once the table is ready.
- By keyboard or switch, each column has buttons for the same moves: add and
  remove while building, bundle ten in addition, take away and unbundle one in
  subtraction. They show only while one of them has focus, and each press is
  one move in the column he chose. Where a column fits two side by side they
  show over their columns; otherwise only the focused column's buttons show,
  beside the table, with that column outlined, so they never cover a disk.

```
 100s │   10s      │    1s
──────┼────────────┼──────────────
      │ ● ● ● ●    │ ● ● ● ● ● ● ●      ← 47
      │ ● ● ●      │ ● ● ● ● ● ● ● ●    ← 38
```

### Break apart — *as described by the owner from the worksheet*

Drawn as a tree, top to bottom, with a bubble for every number he works out:

```
     87          −          23
    /  \                   /  \
 (80)  (7)              (20)  (3)

 80 − 20 = (60)        7 − 3 = (4)
          \              /
           60 + 4 = (64)
```

- He fills the bubbles in order: the parts of the first number, the parts of
  the second, one result per place, then the total. Each bubble is typed on
  the keypad and checked before the next opens.
- One branch per place that either number uses: two for two-digit problems,
  three for three-digit. A place a number doesn't have is a `0` bubble.
- Addition uses the same tree with `+` throughout, and works with or without
  regrouping (`47 + 38` → `70` and `15` → `85`).
- Subtraction first uses the plain split, as the worksheet has it: `87 − 23`
  splits into `80` and `7`, `20` and `3`, then `80 − 20 = 60`, `7 − 3 = 4`,
  `60 + 4 = 64`. Its lesson teaches that split only.
- Taking away with regrouping splits the first number so every place can be
  subtracted: `52 − 17` splits `52` into `40` and `12`, then `40 − 10 = 30`,
  `12 − 7 = 5`, `30 + 5 = 35`. Its lesson on `52 − 17` is taught in the
  tutorial before free play, but in Mine it unlocks once Mars has been
  reached.
- Before then break apart turns a take-away that needs regrouping down with
  "Break apart can't split this one yet. Try another way.", so he picks
  another tool. In Practice it draws take-aways of the same size that need
  no regrouping instead, and the level stays as it is.
- If he enters the plain part (`70` in `73 − 47`) on a problem that needs
  the regrouped one, the game says he can't take `7` from `3` and to move one over, without
  giving the numbers. *(My call.)*
- On a sideways phone or small sideways tablet where the wide tree's numbers would be under 14px (up to 647px wide
  or 421px tall, or, from 501px tall, up to 725px wide or 540px tall), on an upright phone narrower than 462px, and on
  a wider upright phone or tablet whose tree is too short for them (462-500px wide up to 588px tall or 601-838px tall,
  501-600px wide up to 857px tall, and wider up to 908px tall), the tree
  is drawn with bigger numbers and bubbles, and a three-place tree writes each place sum on two lines, broken
  after the sign (`300 +` over `200 =`), so the bubble still fits beside it.

### Number line: count up to subtract — *from curriculum research; details my call*

- Subtraction offers two ways before the first hop: count back from the first
  number (as above) or count up from the second. On an upright phone 450–567px
  tall the two choices share the message's line and are hidden while a message
  shows.
- Count up: `73 − 47` starts at `47`; the `73` he must reach is marked. He
  hops `+3`, `+20`, `+3`, typing each landing, then is asked how far he hopped
  in all and types `26`. The hops stay labelled so he can add them.

### Number bonds — *from curriculum research; details my call, unconfirmed against a worksheet*

A whole with two parts beneath it, used to reach a round number.

- Addition, "make the next ten": `47 + 38`. He says how far `47` is from the
  next ten (`3`), splits `38` into `3` and `35`, then `47 + 3 = 50`, then
  `50 + 35 = 85`. When the first number is already a round ten, he makes the
  next hundred instead (`290 + 137` → `10` and `127`).
- Subtraction, "take from the ten": `73 − 47`. He names the ten just above
  `47` (`50`), splits `73` into `50` and `23`, then `50 − 47 = 3`, then
  `3 + 23 = 26`. When the second number is a round ten, he takes from the
  hundred (`143 − 90` → `100` and `43`).
- Problems that don't suit a bond (nothing to make, or the round number is
  bigger than the first number) are not offered with this tool; another
  problem is drawn.
- Every bubble and each equation result is typed and checked in order.

### Disk table: written form alongside — *from curriculum research; details my call*

- The problem is shown stacked vertically beside the disks.
- It mirrors what he does with the disks: bundling writes a small `1` below
  the next column ("new groups below"); unbundling crosses out the digit he
  took from and writes the renamed numbers above.
- Display only in this version: he still types the total after counting.

## Curriculum links

Each method points to the school page that teaches it, so a parent can see
the same idea in the curriculum's words and a child can see the game's method
is the one from class.

- **One list.** `src/curriculum.js` holds one entry per method: number line;
  break apart, two-digit; break apart, three-digit; disk table; number bonds,
  adding; number bonds, taking away. Each entry has a name, its standards, a
  short explanation in the game's own words with one worked example, one
  Eureka Math link, and an Illustrative Mathematics link only where that page
  shows the same method. Eureka Math (Great Minds, *A Story of Units*), the
  source of the game's methods, is the main source: its grade 2 parent tip
  sheets (PDF, © 2016 Great Minds, linked only). The grade 2 family materials
  of Illustrative Mathematics K–5 (first edition, CC BY 4.0), units 2, 4 and
  7, are the supplement. Each address is written once, as a constant with a
  comment naming its source and its copyright or license. The Great Minds page
  that lists the tip sheets is not linked, because it asks for a form first.
  Each entry also has a Khan Academy video link (Khan Academy's 2nd grade
  course, linked only) where Khan has a video of the same method. Number
  bonds, taking away, has none, because Khan has no take-from-a-ten video and
  its nearest ones subtract down to ten or count, which is a different method.
- **Two standards.** `2.NBT.B.5`: add and take away numbers up to 100 using
  tens and ones. `2.NBT.B.7`: add and take away numbers up to 1000 using
  hundreds, tens and ones, making and breaking apart tens and hundreds. The
  number line, disk table and both number bonds entries list both, because
  the game uses them at every level. Break apart is split by size.
- **Which page each tool links.** The number line links the Eureka sheet for
  Module 7, Topic E and IM Unit 4, in either mode. Break apart links Module 1,
  Topic B and IM Unit 2 when both numbers are below 100, and Module 4, Topic F
  and IM Unit 7 when either has three digits. The disk table links Module 4,
  Topic C and IM Unit 2; the IM page and the Khan video use blocks rather
  than disks, and the explanation says blocks show the same tens and ones.
  Number bonds links
  Module 4, Topic D when adding and Module 1, Topic B when taking away, and no
  IM page, because IM never uses number bonds. The choice is made from the
  problem on screen.
- **On the play screen.** Outside a lesson, a "How does this work?" link sits
  in the row with "Show me how", and stays there when the number line switches
  mode. During a lesson it is a small "?" in the top bar beside the stats,
  because the lesson row has no room for it without moving the tool. On
  screens 500px tall or less it is hidden for the lesson and comes back once
  the lesson is skipped or finished. There the bar and the lesson row mostly
  share the top line and a link there pushed the keypad's bottom row off
  screen; on an upright phone 450px tall or more every tool puts the lesson
  row under the bar instead. The link opens the method's Eureka
  Math tip sheet in a new tab and leaves the game as it was.
- **A page for grown-ups.** "For grown-ups", a smaller button below Practice
  on the home screen, opens "How each method works": the six entries in
  order, each with its standards and explanation, then its links: the Eureka
  Math tip sheet first, the Illustrative Mathematics page where there is one,
  then the Khan Academy video where there is one, each named by its source.
  Each link opens in a new tab, its spoken name ends with "(opens in a new
  tab)", and it shows a small new-tab marker, an arrow leaving a box, after
  its words.
  The video link is on this page only: "How does this work?" and the lesson
  "?" stay on the Eureka sheet, because Khan's pages suggest more videos and
  ask the viewer to sign in. The page explains the
  methods; it is not the parent dashboard or progress report listed under
  Non-goals, and it shows nothing about the player.
- **Link, never copy.** The game links to curriculum pages and never copies,
  quotes or loads their content. The explanations are the game's own words,
  and the page still loads nothing from the network.

## Modes and world

One space world; both modes feed it.

- **Arcade — mining runs.** A streak of problems. He picks the tool. Each
  solved problem earns ore; a streak bonus rewards consecutive first-try
  solves. No timer, no lose state.
- **Shop — ship and base.** Ore buys ship parts, base modules, paint, alien
  pets. Purchases are visible in story mode.
- **Story — mission across the solar system.** He is the ship's captain. Each
  stop (Moon, Mars, asteroid belt, …) is a short chapter. Problems are part of
  the plot ("Tank holds 347 fuel, we mined 285 more"). Each chapter leans on
  one tool: number line as flight path, disk table as cargo bay with crates of
  100/10/1. Story text is hand-written and fixed, about five chapters to
  start; numbers inside are generated per difficulty so replays differ. Each
  stop includes real, accurate space facts.
- **Hints.** A wrong step shows what went wrong on that step. One worked
  example is available on request. No long tutorials.
- **Reading.** Short lines on screen, with a speaker button that reads them
  aloud using the browser's built-in speech.

## Saved progress

- One `localStorage` entry: ore, owned items, current level, story position.
- If the saved data is missing or unreadable, start fresh and tell him so
  rather than failing silently.
- Saved progress belongs to the web address the game is served from. Changing
  the address later wipes his ore and items, so the address is fixed before he
  starts playing for real. **Open: where it is hosted.**
- The speaker button counts as the tap iPad Safari requires before it will
  speak.

## Build order

1. Number line + disk table, arcade mode, ore counter.
2. Shop for spending ore.
3. Story mode, chapters 1–2.
4. Break apart + number bonds, remaining chapters.

His reaction to slice 1 steers the rest. Each slice gets its own plan.

## Left to the builder

- File layout, visual style, colours, sounds.
- Ore amounts, prices, level-change thresholds.
- Chapter text and which facts to use (must be verifiable).
- Local dev serving: JS modules do not load from `file://`, so any static
  server is needed (for example `python -m http.server`).
