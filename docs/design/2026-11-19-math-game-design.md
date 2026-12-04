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
- Problems follow his school's curriculum, Eureka Math² grade 2: each problem
  stays within the module and topic he has reached (Module structure, below),
  apart from an occasional introductory preview of the next module: an easy
  problem with no regrouping from the start of that module's first topic
  (Preview, below). So three-digit problems and regrouping come when his
  class reaches them. This replaces the first design's goal of three-digit
  problems with regrouping from day one. The owner chose it so the game
  matches what he does at school: outside a preview, Module 2 never deals a
  sum over 200, and no topic deals regrouping before the topic that teaches
  it (#484). The owner allows only introductory bleed-over, so a preview is
  never the next module's full range.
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

- **Problem generator.** Input: a topic and an operation. Output: two
  operands and the operation, drawn by that topic's rule: the numbers'
  ranges, the largest sum and which regroups it allows, as Topics per stop
  under Module structure gives them (`topicProblem` in `src/topics.js`).
  Sums never exceed 999; differences never go below 1. Mine picks the topic
  by where he is and his current topic; Practice uses the topic he picks.

- **Step checker per method.** Given the problem and the steps taken so far,
  says whether the latest step is valid and whether the problem is complete.
  Any mathematically valid path is accepted, not one canonical path.

## The four tools

Each tool is a screen component that takes a problem and reports "solved".
Modes do not know which tool is in use.

The on-screen names, Open number line, Place value disks, Break apart and
Number bond, come from the "Tool:" rows of
`docs/research/eureka-math-squared-grade-2.md` (The game's tools beside Eureka
Math²). Break apart keeps the opening words of Eureka Math²'s "break apart and
add like units", because the whole phrase is too long for a button and does
not fit taking away.

### Open number line (slice 1)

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
- The benchmark path: when the number added or taken away is close to a round
  number, hop past to the round number, then hop back a little: `57 + 39` is
  `+40` then `−1`, and `145 − 9` is `−10` then `+1`. Close means 1 to 3 below
  the next ten, which is the round number, hopped as its hundreds and then its
  tens (`57 + 139` is `+100`, `+40`, `−1`), or 90 to 99 in its last two
  digits, where the round number is the next hundred, in one hop. The round
  number's hop must stay on the line (`benchmarkPath` in `src/lessons.js`,
  the "close" limits of issue #526). Eureka Math² teaches adding on the open
  number line this way, and counts back by a benchmark number too
  (`docs/research/eureka-math-squared-grade-2.md`, Number line, differences 1
  and 6). Show me how offers the benchmark lesson for a problem that suits
  the path and the by-place lesson otherwise.
- Show me how, on any tool, offers only a lesson of a module whose stop he
  has reached, as the tutorial does, so he never meets a later module's
  lesson early (#484). Before Mars, a problem that suits the benchmark path
  gets the by-place lesson, and a tool or mode with no Module 1 lesson (count
  up, the disks, the number bond) offers no Show me how.
- Once he has reached Psyche, Show me how on the open number line offers the
  Module 4 lesson, `numberline:hundreds+` or `numberline:hundreds-`, for a
  problem that fits 4A's rule (plain tens, no ten or hundred composed or
  decomposed), and the lesson it offered before for every other problem. A
  lesson names its topic in `LESSON_DATA` (`src/lessons.js`), and
  `fitsTopic` in `src/topics.js` tests a problem against the same rule Mine
  deals by.
- Free play still accepts any correct path, as before. Once he has hopped past
  the answer, the hint says so and how to get back: "You went past the
  answer. Tap Hop to hop back." It names no number, so it never gives a hop
  size or the answer.
- Line rescales to fit the problem.

```
47 + 38 = ?
      +30            +8
   ╭────────╮    ╭────────╮
───●────────●────●────────●───
   47       77            [ ? ]
 [ +100 ] [ +10 ] [ +1 ] [ custom hop ]
```

### Place value disks (slice 1)

- A place value chart with columns for 100s, 10s, 1s. Tap a column to drop
  a disk; tap a disk to remove it.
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
  - Before he takes away, the line beside the chart checks one place at a
    time, ones first, naming what the place has and what is still to take
    from it: "2 ones, 5 to take. Not enough! Unbundle a ten." or "12 ones, 5
    to take. Enough! Take away 5 ones." A place with too few says to
    unbundle from the next place up, or from the hundreds when the tens are
    empty. A tap on a place with too few is refused before any disk leaves
    it, and the message names the unbundle to make ("Not enough ones to take
    5. Unbundle a ten."). A place with enough can be taken from in any
    order. Eureka Math² asks whether a place can be subtracted before it
    unbundles (`docs/research/eureka-math-squared-grade-2.md`, Disk table,
    difference 3).
  - Where disks are drawn smaller than a 44-point touch target, a press
    anywhere in a column counts as a press on one of its disks, to tap away
    or drag up, because in taking away every disk in a column is the same.
    Once he has taken away all he needs and the keypad is open, a press in
    the blank space beside the drawing does nothing. *(My call.)*
  - Once he has taken away every disk he needs, the line beside the chart
    says "Now tap Count it." instead of what to take away. A keyboard or
    switch press that unbundles, or that takes the last disk a place needs
    while no other place is part-way taken, says the next check after the
    counts, or "Now tap Count it." once everything is taken.
- Where the disks are drawn too small for a bold "100" at 14px to fit inside
  one, no disk shows its number; the column heading and the disk's colour
  still tell its value. *(Agreed.)*
- On an upright phone 450–600px tall, Count it leaves the keypad closed while
  a column still holds 10 or more, or while taking away is not finished, so
  the chart keeps its room. The message says why, and the keypad opens by
  itself once the chart is ready.
- By keyboard or switch, each column has buttons for the same moves: add and
  remove while building, bundle ten in addition, take away and
  unbundle a ten (or a hundred) in subtraction.
  They show only while one of them has focus, and each press is
  one move in the column he chose. Where a column fits two side by side they
  show over their columns; otherwise only the focused column's buttons show,
  beside the chart, with that column outlined, so they never cover a disk.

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
- Taking away with regrouping unbundles a ten (or a hundred) in the first number so every place can be
  subtracted, and renames the first number in units, as Eureka Math² does: `52 − 17` renames 52 as 4 tens and 12
  ones, typed as `4` then `12`, with each bubble showing its count over its unit ("4" over "tens"). The sums
  still use the values, `40 − 10 = 30`, `12 − 7 = 5`, `30 + 5 = 35`. Every place of the first number is renamed,
  one that keeps its digit too (3 hundreds in `352 − 117`), and once the whole rename is in, the tree's label
  for a screen reader says it: "52 renamed as 4 tens and 12 ones". Its lesson on `52 − 17` is a Module 2 lesson,
  taught in the tutorial on first reaching Mars, and in Mine it unlocks once
  Mars has been reached too.
- Before then break apart turns a take-away that needs regrouping down with
  "Break apart can't split this one yet. Try another way.", so he picks
  another tool. In Practice it draws again from the picked topic until the
  take-away needs no regrouping.
- If he enters the plain digit (`7`, the tens of `73 − 47`) on a problem that needs
  the regrouped one, the game says he can't take `7` from `3` and to unbundle one from a bigger place, without
  giving the numbers. *(My call.)* Any other wrong count, the value `60` too, gets "Not quite. Unbundle 73. How
  many tens?"
- On a sideways phone or small sideways tablet where the wide tree's numbers would be under 14px (up to 647px wide
  or 421px tall, or, from 501px tall, up to 725px wide or 540px tall), on an upright phone narrower than 462px, and on
  a wider upright phone or tablet whose tree is too short for them (462-500px wide up to 588px tall or 601-838px tall,
  501-600px wide up to 857px tall, and wider up to 908px tall), the tree
  is drawn with bigger numbers and bubbles, and a three-place tree writes each place sum on two lines, broken
  after the sign (`300 +` over `200 =`), so the bubble still fits beside it. The unit bubbles keep their count
  and word at that same bigger size, as wide as "9 hundreds" needs.

### Open number line: count up to subtract — *from curriculum research; details my call*

- Subtraction offers two ways before the first hop: count back from the first
  number (as above) or count up from the second. On an upright phone 450–567px
  tall the two choices share the message's line and are hidden while a message
  shows.
- Count up: `73 − 47` starts at `47`; the `73` he must reach is marked. He
  hops `+3`, `+20`, `+3`, typing each landing, then is asked how far he hopped
  in all and types `26`. The hops stay labelled so he can add them.

### Number bond — *from curriculum research; details my call, unconfirmed against a worksheet*

A whole with two parts beneath it, used to reach a round number.

- Addition, "make the next ten": the addend closer to its next ten makes it
  and the other is broken apart. In `25 + 38` he is asked
  `38 + what makes the next ten?` (`2`), breaks `25` apart into `2` and `23`, then `38 + 2 = 40`, then
  `40 + 23 = 63`. When both are as close (`46 + 36`), or either number is a
  round ten, the first number makes it; when the first number is a round ten,
  he makes the next hundred instead (`290 + 137` → `10` and `127`). The
  drawing keeps the written order and hangs the parts under the number split.
  Eureka Math² makes the ten with the closer addend
  (`docs/research/eureka-math-squared-grade-2.md`, Number bonds, difference 1,
  2A lesson 5).
- Subtraction, "take from the ten": `73 − 47`. He names the ten just above
  `47` (`50`), which the lesson calls the benchmark number, breaks `73` apart
  into `50` and `23`, then `50 − 47 = 3`, then
  `3 + 23 = 26`. The bond takes from the next ten only when the number taken
  away ends in 7, 8 or 9. It takes from the next hundred when that number is
  90 to 99 past a hundred (`145 − 94` → `100` and `45`, then `100 − 94 = 6`,
  then `6 + 45 = 51`) or is a round ten (`143 − 90` → `100` and `43`). Eureka
  Math² only says "close"; the limits of 3 below a ten and 10 below a hundred
  are mine (issue #526), not the curriculum's. Whenever the round number is a
  hundred, the prompt and the wrong-answer line say "hundred" (`145 − 98`
  asks which hundred comes just after `98`).
- Problems that don't suit a bond (nothing to make, the round number is
  bigger than the first number, or the number taken away is not close to its
  next ten or hundred) are not offered with this tool. Mine says so in a line
  read aloud ("14 is not close to the next ten or hundred. Try another way."
  for `52 − 14`); Practice draws another problem.
- Every bubble and each equation result is typed and checked in order.

### Place value disks: written form alongside — *from curriculum research; details my call*

- The problem is shown in vertical form beside the disks, which a screen
  reader names "Vertical form".
- It mirrors what he does with the disks: bundling writes a small `1` below
  the next column ("new groups below"); unbundling crosses out the digit he
  took from and writes the renamed numbers above.
- Display only in this version: he still types the total after counting.

## Curriculum links

Each method points to the school page that teaches it, so a parent can see
the same idea in the curriculum's words and a child can see the game's method
is the one from class.

- **One list.** `src/curriculum.js` holds one entry per method: open number
  line; break apart, two-digit; break apart, three-digit; place value disks;
  number bond, adding; number bond, taking away.
  Each entry has a name, its standards, a
  short explanation in the game's own words with one worked example, a line
  naming the Eureka Math² module and topics that teach its method, one
  Eureka Math link, and an Illustrative Mathematics link only where that page
  shows the same method. The explanation uses Eureka Math²'s terms (hop,
  benchmark number, break apart, like units, place value chart, bundle,
  unbundle, make the next ten, decompose, take from a ten). The school's
  edition is Eureka Math² (Great Minds, 2021 and later), and the module and
  topic line comes from `docs/research/eureka-math-squared-grade-2.md`. Only a
  topic title that file marks verified is shown, which today is only 4C's,
  "Simplifying Strategies for Subtracting Within 1000"; each module title is
  written once, as a constant citing that file. The Eureka Math link is a
  grade 2 parent tip sheet from the original edition (Great Minds, *A Story
  of Units*), the source of the game's methods (PDF, © 2016 Great Minds,
  linked only). The grade 2 family materials
  of Illustrative Mathematics K–5 (first edition, CC BY 4.0), units 2, 4 and
  7, are the supplement. Each address is written once, as a constant with a
  comment naming its source and its copyright or license. The Great Minds page
  that lists the tip sheets is not linked, because it asks for a form first.
  Each entry also has a Khan Academy video link (Khan Academy's 2nd grade
  course, linked only) where Khan has a video of the same method. Number
  bond, taking away, has none, because Khan has no take-from-a-ten video and
  its nearest ones subtract down to ten or count, which is a different method.
- **Two standards.** `2.NBT.B.5`: add and take away numbers up to 100 using
  tens and ones. `2.NBT.B.7`: add and take away numbers up to 1000 using
  hundreds, tens and ones, making and breaking apart tens and hundreds. The
  open number line, place value disks and both number bond entries list both,
  because the game uses them in every topic. Break apart is split by size.
- **Which page each tool links.** The module and topic numbers here are the
  original edition's, printed on its tip sheets, not Eureka Math²'s. The open
  number line links the Eureka sheet
  for Module 7, Topic E and IM Unit 4, in either mode.
  Break apart links Module 1,
  Topic B and IM Unit 2 when both numbers are below 100, and Module 4, Topic F
  and IM Unit 7 when either has three digits. Place value disks link Module 4,
  Topic C and IM Unit 2; the IM page and the Khan video use blocks rather
  than disks, and the explanation says blocks show the same tens and ones.
  Number bond links
  Module 4, Topic D when adding and Module 1, Topic B when taking away, and no
  IM page, because IM never draws a number bond. The choice is made from the
  problem on screen.
- **On the play screen.** Outside a lesson, a "How does this work?" link sits
  in the row with "Show me how", and stays there when the open number line
  switches mode. During a lesson it is a small "?" in the top bar beside the
  stats, because the lesson row has no room for it without moving the tool.
  On a phone, upright or on its side, a lesson's stats may break between the
  ore and its amount, so a three-digit Module 4 problem leaves room for the
  link and for the lesson line beside the bar. From 501px tall, up to 407px
  wide, the bar's spacing also narrows and the problem shrinks, so it fits
  beside the link down to 320px wide. On screens 500px tall or less the link is
  hidden for the lesson and comes back once the lesson is skipped or finished.
  There the bar and the lesson row mostly share the top line and a link there
  pushed the keypad's bottom row off screen; on an upright phone 450px tall or
  more every tool puts the lesson row under the bar instead. The link opens
  the method's Eureka Math tip sheet in a new tab and leaves the game as it
  was.
- **A page for grown-ups.** "For grown-ups", a smaller button below Practice
  on the home screen, opens "How each method works": the six entries in
  order, each with its standards and explanation, then one paragraph naming
  where Eureka Math² teaches the method ("Eureka Math² teaches it in Module 2,
  …"), ending with the edition note: "The tip sheet is from the original
  Eureka Math, so the module number printed on it is not the Eureka Math²
  one." Then its links: the tip sheet first, in the words "Original Eureka
  Math tip sheet (PDF)", the Illustrative Mathematics page where there is one,
  then the Khan Academy video where there is one, each named by its source.
  The note sits in its own paragraph rather than in the link's words, so the
  link stays short on a narrow screen, and a screen reader reads it just
  before the link.
  Each link opens in a new tab, its spoken name ends with "(opens in a new
  tab)", and it shows a small new-tab marker, an arrow leaving a box, after
  its words.
  The video link is on this page only: "How does this work?" and the lesson
  "?" stay on the Eureka sheet, because Khan's pages suggest more videos and
  ask the viewer to sign in. The page explains the
  methods; it is not the parent dashboard or progress report listed under
  Non-goals, and it shows nothing about the player apart from the module
  and topic setting in Module structure below.
  Right under its heading sits one setting, a switch reading "Sound
  effects: On" or "Sound effects: Off". It turns every sound effect on or
  off at once and is remembered in the save. It is a setting, not a report:
  the page still shows nothing about how he is doing. The start screen has
  the same switch beside "For grown-ups", drawn as two music notes, struck
  through when off, so he can turn sound on and off himself. It is notes,
  not a speaker, because the read-aloud speaker on the same screen still
  reads with effects off. A screen reader hears the same name and state,
  "Sound effects, switch, on" or "off", and both switches change the one
  saved setting.
- **Link, never copy.** The game links to curriculum pages and never copies,
  quotes or loads their content. The explanations are the game's own
  sentences, using Eureka Math²'s terms, and the page still loads nothing
  from the network. No Eureka Math² page is linked, because no public
  Eureka Math² page covers a method.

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
  one tool: open number line as flight path, place value disks as cargo bay
  with crates of 100/10/1. Story text is hand-written and fixed, about five
  chapters to start; numbers inside are generated per difficulty so replays
  differ. Each stop includes real, accurate space facts.
  - Which Eureka Math² module each stop teaches, and the problems it deals,
    is set out in Module structure below.
- **Hints.** A wrong step shows what went wrong on that step. One worked
  example is available on request. No long tutorials.
- **Reading.** Short lines on screen, with a speaker button that reads them
  aloud using the browser's built-in speech.
- **Sounds.** Effects are made in the browser with the Web Audio API, so the
  game ships no sound files and loads nothing for them. There are six, each
  under a second:
  - `solved`: a short rising jingle each time a problem is solved, on every
    tool and in every mode, the same for a first-try solve and a later one.
  - `signal`: three beeps on the story scene where the computer picks up the
    signal.
  - `liftoff`: a rising blast-off rumble on the liftoff scene, and on the
    flight screen between two places on the map (which reduced motion skips).
  - `landing`: a falling touchdown on the landing scene.
  - `radio`: a crackle of short blips on the radio message scene.
  - `unlocked`: a short two-note chime when a ship is built, a suit is
    bought, a helper is bought or a base module is built. A refused purchase
    plays nothing, and neither does wearing a suit already owned.

  The scenes sound the same in "Watch the story". No other story scene, story
  break or ending panel has a sound. The Build and Buy buttons sound, through
  `unlocked`, only when they succeed, and no other button has a sound. A
  scene's effect stops when the scene is left, and the flight's when the
  flight ends. The rules every effect follows:
  - Never over read-aloud. An effect due while a line is being read is
    skipped, not saved for later, and an effect still sounding stops when a
    line starts being read. Read-aloud is never cut or delayed by an effect.
  - One quiet volume for every effect, well below full, so effects sit under
    the reading voice.
  - Never in the way. Playing an effect returns at once; no button waits for
    it and no timer holds the game.
  - Its own setting only. The grown-ups page switch and the start screen's
    music note switch turn effects off; the device's reduced-motion setting
    does not.
  - Nothing for screen readers. An effect adds no words, no element and
    nothing spoken; the solved banner reads the same with sound on or off.
  - Silent where audio can't play. Audio is created or resumed only from a
    tap or key press, as iPad Safari requires. Until then, or when audio is
    missing, locked, suspended or interrupted, the effect is dropped with no
    error.

## Saved progress

- One `localStorage` entry: ore, owned items, story position. It also keeps a
  `level` from 1 to 5, from before topics, so every save still loads;
  nothing reads it any more.
- If the saved data is missing or unreadable, start fresh and tell him so
  rather than failing silently.
- Saved progress belongs to the web address the game is served from. Changing
  the address later wipes his ore and items, so the address is fixed before he
  starts playing for real. **Open: where it is hosted.**
- The speaker button counts as the tap iPad Safari requires before it will
  speak.
- The sound effects setting is kept in the same entry (`sound`), on unless it
  was turned off on the start screen or the grown-ups page; a save from
  before it, or one holding anything but off, loads with sound on.
- His current topic is kept in the same entry (`topic`: `1`, `2A` … `4E`, or
  `null` once every topic is finished), with how many of its Mine problems he
  has solved on the first try (`topicSolves`, 0 to 9). A new save starts on
  `1`. A save from before topics, or with a damaged topic, loads at 2A with a
  count of 0, losing nothing else, as built (Old saves, in Module structure
  below).

## Module structure

This section is the plan for following Eureka Math² grade 2, the curriculum
the player's school uses. Part of it is built. The save keeps his current
topic, and Mine deals by Stops and Topics per stop below (`src/topics.js`),
by the place he is at and his current topic, as the "Where he is / Mine
deals" table says. Moving to the next topic and Old saves are built, and a
Mine problem's play screen shows where it came from (`Module 1 ·`,
`Module 2, Topic B ·`, `Review ·`, `Preview ·`).
Preview is built: every tenth current-topic problem Mine deals in a sitting
is a preview of the next module, labelled `Preview ·`, by the rules in
`src/topics.js`. Practice's Topic choice is built: it offers each topic he
has reached and deals by the one he picks, its play screen showing that
topic's label, and the levels are gone, so a lesson's play screen shows only
his ore. Lessons are
taught by module (`TUTORIAL` in `src/tutorial.js`): the four Module 1
lessons on the trip to the Moon, and each later module's lessons once he
first reaches its stop, so Module 2's eight wait for Mars and Module 4's two
for Psyche. The first landing on
Mars plays Module 2's story break, a few story panels after the fact card
saying why bigger numbers need new ways to solve them, and each Module 2
lesson's ready screen has its own story line, a job there, while Mars is the
farthest stop he has reached. The first landing on Psyche plays one stand-in
panel with the flight's picture, saying the numbers get even bigger, until
#521 gives Psyche its own break, and each Module 4 lesson's ready screen has
a job on the asteroid while Psyche is the farthest stop he has reached. The
grown-ups setting is built.

Every fact about Eureka Math² used here comes from
`docs/research/eureka-math-squared-grade-2.md`, cited by topic: 2B is
Module 2, Topic B. A rule that rests on a fact marked unverified there is
marked *provisional* and says what would change it. The module numbers under
Curriculum links (Module 7 Topic E, Module 1 Topic B, Module 4 Topics C, D
and F) are the original edition's, *A Story of Units*, not Eureka Math²'s.
They are left as they are.

Words used below:

- A **topic rule** says which problems a topic deals: the operations, the
  number ranges, and the regrouping allowed. Regrouping is counted place by
  place, as `countRegroups` in `src/problems.js` counts it: adding composes a
  ten or a hundred, taking away decomposes one. A rule that allows some
  regrouping also deals problems with less or none; "None" means none.
- The **current topic** is the first topic, in the order of the tables
  below, that he has not finished.

### Stops

| Place id | Place | Stop |
|---|---|---|
| `moon` | Moon | Module 1 |
| `mars` | Mars | Module 2 |
| `psyche` | Psyche | Module 4 |
| `europa` | Europa | Mixed review of Modules 1, 2 and 4 |
| `titan` | Titan | Mixed review of Modules 1, 2 and 4 |
| `pluto` | Pluto | Mixed review of Modules 1, 2 and 4 |
| `proxima-b` | Proxima Centauri b | Mixed review of Modules 1, 2 and 4 |
| `trappist-1e` | TRAPPIST-1e | Mixed review of Modules 1, 2 and 4 |
| `andromeda` | The Andromeda planet | Mixed review of Modules 1, 2 and 4 |

- **Mixed review** deals each problem from one topic of Modules 1, 2 and 4
  (the Moon's one topic, 2A to 2D and 4A to 4E), every topic equally likely,
  by that topic's rule. Sums are at most 999: 1,000 itself is never dealt,
  because the place value chart has no thousands column and the open number
  line stays between 0 and 999. *(my call, confirmed by the owner)*
  Differences are never below 0: as today, the first number of a take-away is
  bigger than the second, so a difference is at least 1.
- **Modules 3, 5 and 6 get no stop.** Module 3 has no adding or subtracting.
  Module 5 adds and subtracts only with money and measures, and Module 6
  practises adding and subtracting fluently in its last topic; both are left
  to #487 and #488.
- **Ships and modules.** Travel stays as it is: ships open places, travel is
  free and goes both ways, and no gate is added. The places open in module
  order (the Scout reaches Mars, the Hauler Psyche and Europa), but a ship
  can take him to a stop before he has finished the topics before it. So
  Mine picks what to deal by comparing the module of the place he is at with
  the module of his current topic: *(my call, confirmed by the owner)*

  | Where he is | Mine deals |
  |---|---|
  | The stop of his current topic's module | The current topic |
  | The stop of a later module, or a review place, before every topic is finished | The current topic, so nothing comes out of order |
  | The stop of a module he has finished | Review of that module: each problem from one of its topics, equally likely |
  | A review place after every topic is finished | Mixed review |

  So a topic is worked only at its own stop or farther out. At an earlier
  stop he gets review, which never counts toward a topic. A player who
  finishes the Moon's topic before he has the Scout gets Module 1 review at
  the Moon until he flies on.

### Topics per stop

Each stop's topics, in order, with the range Eureka Math² uses (from the
research file) and the rule the game deals by. In the Rule column, *Firm*
means the rule rests only on verified facts, and *Provisional* that it rests
on one marked unverified. A topic that teaches only one operation deals the
other one by an earlier rule, named in the table, so a Mine problem can still
be either. These rules are *(my call, confirmed by the owner)*.

**Moon (Module 1).** Module 1 is mostly place value. Its only adding or
subtracting in the sources is 1E's word problem within 100, solved by
counting on, and it builds on grade 1's ways of adding within 100 (add tens
then ones, add like units, make the next ten). So the Moon deals one kind of
problem for all of 1E to 1I, and counts them as one topic, "Module 1".

| Topic | Title | Eureka Math² range | Deals | Regrouping | Rule |
|---|---|---|---|---|---|
| 1A–1D | 1B: "Metric Measurement and Concepts About the Ruler"; 1A, 1C, 1D: unverified | Measurement and data | Nothing: out of scope (#485) | — | — |
| 1E | Unverified | Within 100 | Adding and taking away: both numbers 10–99, sum at most 99 | None | *Provisional* |
| 1F | Unverified | Three-digit numbers, within 1,000 | As 1E (one Moon topic) | None | *Provisional* |
| 1G | Unverified | Within 1,000 | As 1E | None | *Provisional* |
| 1H | Unverified | Within 1,000 | As 1E | None | *Provisional* |
| 1I | Unverified | Three-digit numbers | As 1E | None | *Provisional* |

The Moon's rule is provisional because the research file leaves unverified
whether 1E to 1I have adding or subtracting beyond 1E's one lesson, and with
what regrouping. The Module 1 Teach book showing problems over 100, or
regrouped by place rather than counted on, would change it.

**Mars (Module 2).** Every Mars topic stays within 200.

| Topic | Title | Eureka Math² range | Deals | Regrouping | Rule |
|---|---|---|---|---|---|
| 2A | Unverified | Adding within 100 and 200 | Adding: one number 10–99, the other 10–199, sum at most 199 (with one number under 100, a sum of 200 always composes a hundred). Taking away: the Moon's rule | Composes a ten; never a hundred | *Provisional* |
| 2B | Unverified | Two- and three-digit addends, within 200 | Adding: one number 10–99, the other 10–199, sum at most 200. Taking away: the Moon's rule | Composes a ten, a hundred, or both | Firm |
| 2C | Unverified | Subtracting within 100 and 200 | Taking away: both numbers 10–200, the first bigger. Adding: 2B's rule | Decomposes a ten or a hundred; never both | *Provisional* |
| 2D | "Topics for Decomposing a Ten and a Hundred to Subtract" | Two- and three-digit totals, within 200 | Taking away: as 2C. Adding: 2B's rule | Decomposes a ten, a hundred, or both | Firm |

- 2A is provisional because whether 2A composes a hundred is unverified. A
  2A problem in the Teach book that composes a hundred would allow it.
- 2C is provisional because only decomposing a ten is seen in 2C's problems.
  Lesson 18's take-from-a-hundred problems would show whether a hundred
  belongs; both are left to 2D, which brings two decompositions in one
  problem (Lesson 25).

**Psyche (Module 4).** Every Psyche topic stays within 999.

| Topic | Title | Eureka Math² range | Deals | Regrouping | Rule |
|---|---|---|---|---|---|
| 4A | Unverified | Multiples of 10 and 100, within 1,000 | Adding and taking away: both numbers multiples of 10 from 10 to 990, sum at most 990, the first bigger when taking away | None | *Provisional* |
| 4B | Unverified | Adding within 1,000 | Adding: one number 100–999, the other 10–999, sum at most 999. Taking away: 2D's rule | Composes a ten, a hundred, or both | Firm |
| 4C | "Simplifying Strategies for Subtracting Within 1000" | Within 1,000 | Taking away: first number 100–999, second 10–999 and smaller. Adding: 4B's rule | Decomposes a ten, a hundred, or both | *Provisional* |
| 4D | Unverified | Three-digit subtracting, within 1,000 | Taking away: as 4C. Adding: 4B's rule | Decomposes a ten, a hundred, or both | *Provisional* |
| 4E | Unverified | Word problems; the ones seen are within 100 | Adding by 4B's rule or taking away by 4D's rule, equally likely | As those rules | *Provisional* |

- 4A is provisional because whether 4A's tens compose or decompose a hundred
  (70 + 50) is unverified. The Module 4 book showing it would allow one
  hundred to be composed or decomposed.
- 4C is provisional because none of its problems is in the sources. The
  Module 4 book would show which regroupings they have.
- 4D is provisional because only one decomposition is seen (Lesson 17). The
  Module 4 book would show whether two belong.
- 4E is provisional because its range beyond 100 is unverified. The Module 4
  book would show it.

No topic deals beyond its module's ceiling, and none needs a regrouping
before the topic that brings it: composing a ten comes in 2A, a hundred in
2B, decomposing a ten and a hundred in 2C, both in one problem in 2D.

### Preview

- While Mine is dealing the current topic, every tenth problem it deals in
  a sitting (the 10th, 20th and so on, counted from when the page loads and
  not saved) is a preview of the next module instead of a current-topic
  problem. *(my call, confirmed by the owner)*
- A preview is introductory: an easy problem from the start of the next
  module's first topic, with no regrouping, never that module's full range.
- While the current topic is in Module 1, a preview of Module 2 (2A, adding
  within 200) is adding with a first number 100–199, a second 10–99, a sum
  at most 199 and no regrouping (123 + 45).
- While the current topic is in Module 2, a preview of Module 4 (4A, adding
  and taking away hundreds and tens in his head) is adding or taking away
  two hundreds: both numbers 100, 200, 300 or 400, a sum at most 400, the
  first number bigger when taking away, and no regrouping (200 + 100,
  400 − 300). Module 4's sums up to 999 wait for Psyche.
- There is no preview while the current topic is in Module 4, after every
  topic is finished, or while Mine deals review.
- A preview never regroups, so it never deals harder material out of order.
  It never counts toward finishing a topic, and a slip on it counts nothing.

### Levels 1 to 5

- The levels are replaced by the topics. *(my call, confirmed by the owner)*
  Mine deals by the rules above and Practice by the topic he picks. `LEVELS`
  and the level's rise and fall go.
- The play screen shows where the problem came from in place of `Level N ·`:
  `Module 1 ·` for the Moon's topic, the module and topic for a Mars or
  Psyche topic (`Module 2, Topic B ·`, `Module 4, Topic A ·`), `Review ·`
  for review of one module or mixed review, and `Preview ·` for a preview.
- Practice's Level choice becomes a Topic choice: one button per topic he
  has reached (each finished topic and the current one), labelled `1`,
  `2A`, `2B` … `4E`, starting on the current topic. Practice deals by that
  topic's rule, still drawing until the picked tool can show the problem as
  `practiceProblem` does today, and never moves a topic.
- The saved `level` stays in the save as a whole number from 1 to 5, so every
  save still loads. It is never changed or read any more. `streak` stays and
  still pays the streak bonus in `recordSolve`; `slips` stays. Neither moves
  anything else any more.

### Moving to the next topic

- A topic is finished when 10 problems dealt from it have been solved on the
  first try in Mine. *(my call, confirmed by the owner)* The next problem
  comes from the next topic.
- The 10 need not be in a row. A slip adds nothing and takes nothing away.
  Leaving, closing the game or coming back days later keeps the count, which
  is saved with the current topic. There is no timer, and nothing he does
  ever moves him back a topic or lowers the count; only a grown-up's setting
  (below) can change his topic.
- Only problems dealt from the current topic count: not review, previews,
  Practice or tutorial lessons. A Mine problem whose Show me how he opened
  does not count either, since he was shown how to do it.
- After 4E every topic is finished, and Mine deals review everywhere.

### Lessons by module

| Lesson | Its problem | Module, topic | Fits the topic's rule |
|---|---|---|---|
| `numberline:+` | 34 + 25 | Module 1 | Yes: two-digit, sum 59, no regrouping |
| `numberline:-` | 68 − 25 | Module 1 | Yes: two-digit, no regrouping |
| `numberline:benchmark+` | 57 + 39 | Module 2, 2A | Yes: composes a ten, sum 96 |
| `numberline:benchmark-` | 145 − 19 | Module 2, 2C | Yes: decomposes a ten |
| `numberline:countup` | 52 − 47 | Module 2, 2C | Yes: decomposes a ten |
| `disks:+` | 38 + 27 | Module 2, 2B | Yes: composes a ten |
| `disks:-` | 32 − 15 | Module 2, 2D | Yes: decomposes a ten |
| `breakapart:+` | 43 + 25 | Module 1 | Yes: no regrouping |
| `breakapart:-` | 87 − 23 | Module 1 | Yes: no regrouping |
| `breakapart:regroup` | 52 − 17 | Module 2, 2D | Yes: decomposes a ten |
| `bonds:+` | 38 + 25 | Module 2, 2A | Yes: composes a ten, sum 63 |
| `bonds:-` | 52 − 17 | Module 2, 2C | Yes: decomposes a ten |
| `numberline:hundreds+` | 440 + 240 | Module 4, 4A | Yes: plain tens, sum 680, no regrouping |
| `numberline:hundreds-` | 760 − 230 | Module 4, 4A | Yes: plain tens, the bigger first, no regrouping |

- No lesson's problem falls outside its module's range or regrouping.
- The four Module 1 lessons teach grade 1's ways that Module 1 builds on (add
  tens then ones, add like units) on problems with no regrouping, so the
  Moon has lessons of its own. Eureka Math² itself names break apart and the
  open number line in 2A. *(my call, confirmed by the owner)*
- `numberline:countup` is placed in 2C, the topic of subtracting strategies,
  although the research file found no Eureka Math² source for counting up to
  subtract.
- Module 4's two 4A lessons, adding and taking away hundreds and then tens
  on the open number line, are taught at Psyche. Whether 4A's tens compose
  or decompose a hundred is unverified in the research file, so neither
  lesson's problem does.

### Old saves

A save with no topic progress, which is every save made before this change,
starts at Module 2, Topic A when it loads, until a grown-up sets his module
and topic (below). *(the owner's call)* The player is on Module 2 at school
now; a grown-up moves him on when his class moves on. Module 1's topic
counts as finished, and 2A's count is 0.

| Save | Lands in |
|---|---|
| A new save | The Moon's topic, count 0. It is not an old save. |
| A save still inside the old tutorial of all ten lessons | 2A. Its finished lessons stay finished and are never taught again. At the Moon only, it finishes only its remaining Module 1 lessons on the trip, and its Module 2 lessons wait for Mars. |
| A save that has finished the tutorial at the Moon only | 2A |
| A save that has reached Mars | 2A |
| A save that has reached Psyche | 2A |
| A save that has reached any place beyond Psyche | 2A |

- Nothing is lost: ore, ships, `at`, `reached`, bases, suits, `wearing`,
  helpers, `lessons`, `level`, `streak` and `slips` are kept as they are. The
  start only adds the current topic and its count. The places, ships and ore
  he has earned stay, wherever his topic starts.
- A save that has been past Psyche, or worked three-digit levels, may be
  ahead of 2A. It is not made to redo anything: places and ships stay open,
  and a grown-up sets the topic his class is on.
- The loader still drops any id not listed in `src/world.js`, as today.

### Grown-ups setting: his module and topic

The "For grown-ups" page has one more setting, so a grown-up can match the
game to his class. *(the owner's call)*

- It sits right under the sound switch, before the method entries, headed
  "Module and topic". A line under the heading names his current topic in
  words, "Now: Module 1" or "Now: Module 2, Topic A", or reads "Every topic
  is finished" once he has finished them all. Under it is one button per
  topic, in order, labelled as Practice's Topic choice is: `1`, `2A` … `2D`,
  `4A` … `4E`. The current topic's button is shown as pressed; none is once
  every topic is finished. The buttons take the Topic choice's layout: one
  row from 584px wide, two rows of five 44px buttons below that.
- Picking a topic makes it the current topic with a count of 0, saved at
  once, and the page redraws with the new line and pressed button while
  focus stays on the button picked. Picking the current topic also starts its
  count again at 0. Every topic before the picked one counts as finished, and
  every topic after it as not finished. Picking a topic before the current
  one is allowed: it is a grown-up's choice, not a miss, so the rule that
  nothing moves him back a topic is about his play, not this setting.
- It changes nothing else: ore, ships, places reached, where he is, bases,
  suits, helpers and lessons stay as they are.
- It works for every save, new or old, at any time.
- Practice keeps the topic he picked there while he has still reached it.
  Once a grown-up moves him back past it, Practice offers his current topic
  instead, so its Topic choice always shows one reached topic pressed and
  deals only from a reached topic.

### Calls confirmed by the owner

The owner confirmed calls 1 to 7 as written and decided call 8 (2026-12-02).

1. Mixed review deals sums up to 999, never 1,000. Confirmed.
2. No travel gate: Mine deals by comparing the place's module with the
   current topic's module, and a topic is worked only at its own stop or
   farther out. Confirmed.
3. The topic rules in the three tables, including the Moon dealing one kind
   of problem for 1E to 1I, and a one-operation topic dealing the other
   operation by an earlier rule. Confirmed.
4. A preview is every tenth problem while Mine deals the current topic in a
   sitting, and is introductory: from Module 1, adding with sums 100–199;
   from Module 2, two hundreds with a sum at most 400; never regrouping.
   Confirmed.
5. Levels are replaced by topics, with the play-screen labels and the
   Practice Topic choice listed. Confirmed.
6. A topic is finished after 10 first-try solves in Mine, not in a row.
   Confirmed.
7. `numberline:+`, `numberline:-`, `breakapart:+` and `breakapart:-` belong
   to Module 1. Confirmed.
8. Grown-up picks: a setting on the "For grown-ups" page chooses his current
   module and topic. Old saves start at Module 2, Topic A until a grown-up
   sets it, and the places, ships and ore he has already earned stay.
   Decided by the owner.

## Build order

1. Open number line + place value disks, arcade mode, ore counter.
2. Shop for spending ore.
3. Story mode, chapters 1–2.
4. Break apart + number bond, remaining chapters.

His reaction to slice 1 steers the rest. Each slice gets its own plan.

## Left to the builder

- File layout, visual style, colours.
- Ore amounts, prices.
- Chapter text and which facts to use (must be verifiable).
- Local dev serving: JS modules do not load from `file://`, so any static
  server is needed (for example `python -m http.server`).
