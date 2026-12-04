# Space Math — The Universe (explore and build)

Date: 2026-11-20

Builds on `2026-11-19-math-game-design.md`. Where the two disagree, this one
wins; the differences are listed under "Changes to the first design".

## Intent

Today the game is a loop with no point: solve a problem, the ore counter goes
up, press Next. Nothing is built and nothing looks like space. The player is a
seven-year-old who likes gather-and-build games and knows a lot about space,
and he has not played yet.

This design gives the ore a purpose. He mines ore by solving problems, spends
it on ships and bases, and uses bigger ships to reach farther real places.
The maths stays exactly as strict as it is now; the world is the reason to
keep doing it.

## Goals

- **He picks the method.** The game deals a problem; he looks at it and
  chooses the method that suits it, then works it step by step. He never picks
  a tool before seeing the problem. Choosing well is part of the skill.
- **Ore builds things he can see.** Ships and bases, bought with ore.
- **Ships gate distance.** A small ship reaches nearby places only. Each
  bigger class reaches farther, up to a mega ship that crosses to another
  galaxy.
- **Places are worth visiting.** Each has something true to learn and a kind
  of ore to mine. Some ships need an ore found only somewhere else, so he has
  to travel to get it.
- **He can make it his.** A character whose space suit he can change.
- **A short lesson per method**, framed as learning to mine with that tool.
- **Playable end to end after the first epic**, however thin. His reaction
  steers the order of everything after it.

## Non-goals

- Trading with alien civilizations on day one. It is the planned home of the
  shop, later (see "Later").
- More than four kinds of ore, ever. Three to start.
- Combat, enemies, timers, fuel that runs out, anything that can be lost.
- Multiplication, division, fractions, word problems.
- Accounts, profiles, a server, sync between devices.
- Image, sound or font files. Everything is drawn in SVG and CSS, and sounds
  are made in the browser with the Web Audio API.

## Anti-goals

- **An answer box with decoration.** If any screen lets him earn ore without
  working a method step by step, the game has failed.
- **A wrong or unlabelled space fact.** He will notice. Every fact about a
  real place must be true and checkable. Every invented place, and every fact
  about one, must be visibly marked as imagined.
- **Ore that arrives without maths** in amounts that matter. Helpers and bases
  may add a little; solving problems must stay the real income.
- **Losing what he built.** A change to the save format must never drop his
  ore, ships, bases or place.
- **Punishing careful work.** No time pressure, no lose state.
- A copy of any existing game's name, characters or look.

## Constraints

Unchanged from the first design: static files, no build step, no
dependencies, iPad Safari by touch first (44-point targets, nothing on hover,
the game's own keypad), laptop mouse still works. Game rules are pure
functions under `src/`, tested with `node --test`; views live in `src/ui/`.

One addition: **the work is built by the software factory, one GitHub issue
per pull request.** So each piece must be small, stand on its own, and have
rules that can be tested without a browser. Nobody checks the factory's work
on the iPad; the owner does that by hand.

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Thin loop first: one epic makes the whole loop work with one ore, one ship and two places. Every later epic widens one thing. | Playable after the first epic and his reaction steers the rest. The first version is thin and some screens are revisited. |
| B | Polish mining first (method picker, hop entry, all lessons), world after. | Lowest risk, independent issues. But still nothing to build for a long time: the same dull loop. |
| C | World first (map, places, ships as content), connect mining last. | Lots of space content quickly. Nothing playable until the end, and loop problems are found late. |

The owner picked A.

## The loop

```
 MISSION (home)          MINE                       SHIPYARD            MAP
 You are at: Moon   →   347 + 285 = ?          →   Scout   ✔ built     ● Moon   (here)
 Iron 120                How will you solve it?     Hauler  60 iron     ● Mars   → Fly
 [Mine] [Shipyard]       line · disks · apart ·             20 ice      ○ Psyche needs Hauler
 [Map]  [Practice]       bonds                      Cruiser needs
                         … he works it … +12 iron           Hauler
```

Each visit opens on a start screen: the name, the mission line ("Mission:
follow the mystery signal"), his character, Play, For
grown-ups, and "You are at" for a saved game. Play leads to the Mission screen,
by way of the method tutorial while any lesson is due (see Lessons).
The first time a new player presses Play, the opening story is told around
the tutorial, as pictures with a line each, with Next and Skip. First three
scenes: he is asleep in bed at night, then his computer beeps with a mystery
signal from far out in space. The last scene shows him running out to his
rocket and finding its fuel tank empty. Its Next (or Skip) leads into the first tutorial problem, and each
tutorial problem on the trip is a job getting the rocket ready on Earth. When he
finishes the last Module 1 lesson, its Next (or Skip) plays the arrival as five panels: liftoff,
the flight towards the Moon following the signal, the landing on the Moon with
the engine out of fuel, a message from Mission Control that the signal comes
from much deeper in space, and the orders to mine ore and build a base and
bigger ships, each one flying farther; Start then opens the Mission screen.
The story counts as seen once its first panel is shown. A "Watch the story"
button on the start screen replays all nine panels, pictures and words only,
for any player whose Play no longer shows it: the three opening scenes, then
the ready panel, then the five arrival panels. The ready panel stands in for
the problems: it shows the rocket beside a full fuel gauge, with the words
"Each problem you solve gets your rocket more ready. When it is full of fuel, it blasts off!"
On the first arrival at
each place from Mars to TRAPPIST-1e, a short story line about the signal shows
above that place's facts, under its own "Story" heading. The Mission screen
shows the latest one, of the farthest place reached, under the mission line.
The first arrival at Andromeda Dream plays a four-panel ending on the same
screen as the opening story, then that place's fact card: he has found the
signal, it was a song that friendly aliens sang to find a new friend, now they
are friends, and he can keep mining, building and flying to visit them. Once
Andromeda Dream has been reached, a "Watch the ending" button beside "Watch the
story" on the start screen replays it, and from then on the mission line says
"Mission done: you found the mystery signal", the Mission screen's story line
says the signal was a song from new friends, and the final goal says "You found
the signal and built it all!".

1. **Mission screen** is the new home: the mission line, where he is, what he
   owns, and his next goal on the path of bases, ships and places, with one
   large button to the screen where he takes it. The buttons for Mine, Shipyard, Map, Practice and
   the rest sit below it.
2. **Mine.** The game deals one problem, addition or subtraction at random, at
   his current level. Level still rises and falls on its own as it does today.
   The problem is shown with the method choices beneath it. He picks one and
   the existing tool opens on that problem. Solving it pays ore of the kind
   found where he is, at today's rates (10, plus the first-try streak bonus).
3. **A method that can't show this problem.** Only number bonds refuses
   problems today. If he picks a method that doesn't fit, the game says why in
   one line and he picks again. Nothing is lost and his streak is untouched.
4. **Shipyard.** Lists ship classes with their cost and what they need. He
   builds one when he has the ore and the bases it needs.
5. **Map.** Draws the places as a dotted trail down the screen, in order from
   the Moon out to Andromeda Dream. Each place has its own drawing, and every
   step along the trail is the same size: the map shows order, not distance.
   A flag marks where he is. He taps a place he can reach to fly there; one he
   can't is padlocked and says which ship it needs. Choosing a place saves it
   at once, then a ship flies from the old place to the new one for a moment
   (a tap or a key skips it) and the place's fact card follows. With reduced
   motion turned on there is no flight: the fact card shows straight away.

**Practice** is today's screen (pick operation, tool and level), kept as it
is behind a button, for drilling one method. It still pays ore. *(My call.)*

## The world

All of it is data: tables in `src/`, with rules as pure functions. Adding a
place, ship or suit should be a few lines of data and a test.

### Ore — three kinds *(names and placement are my call)*

| Ore | Found at | Why it is true |
|---|---|---|
| Iron | Moon, Psyche | The Moon's dark plains are iron-rich rock; Psyche is a metal-rich asteroid. |
| Ice | Mars, Europa, Pluto | Water ice is at Mars's poles, in Europa's shell and in Pluto's crust. |
| Methane | Titan | Titan has lakes and seas of liquid methane; methane is a real rocket fuel. |

**Each place has exactly one kind of ore**, so Mine never has to ask which.
Each ship needs only ore found at places the ship before it can reach, so he
is never stuck. The ore he already has becomes iron. A fourth kind may be
added later; never a fifth.

### Ships — five classes, each reaching farther *(names and tiers are my call)*

| Class | Reaches | Needs |
|---|---|---|
| Scout | Mars | Iron |
| Hauler | Psyche, Europa | Iron, ice |
| Cruiser | Titan, Pluto | More iron and ice |
| Starship | Nearby stars | Iron, ice, methane |
| Mega ship | Another galaxy | A great deal of all three |

He starts on the Moon with **no ship**. Finishing the Moon base and then
building the Scout is his first goal, about two sittings, and flying it to
Mars is his second. A ship needs ore, the one below it built first, and a
finished base at every place that ship opened: the Scout needs the Moon base,
the Hauler the Mars base, and the Cruiser the Psyche and Europa bases.
The Starship needs the Titan and Pluto bases.
The Mega ship needs the Proxima Centauri b and TRAPPIST-1e bases. A
bigger ship reaches everything a smaller one does. Travel is free, instant
and works in both directions: there is no fuel. Ships are invented; nothing
on screen claims they are real. Exact costs are the builder's call.

### Places

He starts on the Moon. Order of opening, nearest first:

Moon → Mars → Psyche → Europa → Titan → Pluto → Proxima Centauri b →
TRAPPIST-1e → a planet in the Andromeda galaxy.

Which Eureka Math² module each place teaches, and the problems it deals, is planned in "Module structure" in `2026-11-19-math-game-design.md`.

- **Real places** carry two or three true facts, each short enough for him to
  read, each with the address of the NASA or ESA page it came from recorded
  beside it in the data.
- **Imagined places** are allowed. The Andromeda planet is the first: no
  planet there has been confirmed. An imagined place shows an "Imagined" badge
  on the map and on its card, and its facts are worded as possibilities
  ("there could be…").
- A real place we know little about (the two exoplanets) says what is known
  and marks the rest as imagined the same way, including the ore mined there.
- **Story text** (the opening story, the tutorial's ready lines, each a job
  getting the rocket ready on Earth, the mission line, the story moments, the
  ending, the done mission line and story line, and the mystery signal they
  follow) is plainly fiction about his own adventure,
  so it carries no "Imagined" badge and is read aloud as written. It still
  states no new fact about a real place, and space facts must be true.
- **Facts are checked twice.** The factory's approver opens the source for
  each fact a pull request adds or changes, confirms the page says it, and
  lists every fact with one or more supporting links in its decision. The pull
  request is then held for the owner, who reads that list and merges. (This is
  a rule in `.claude/agents/approver.md`.)

### Bases

On any place he has reached he can build base modules with ore. A base is
what makes a place feel his, and finishing the base where he is, is the step
toward the next ship. A ship already built stays built whatever its bases.
Starting modules *(my call)*: a landing pad, a habitat dome, a mine. A
place holds at most one of each module. A mine adds a small bonus to ore
earned from problems solved at that place. Modules are bought in the order
landing pad, habitat dome, mine, and each is paid for with the ore found at
that place, so he can always earn it there. A base is finished when all three
are built.

The Base screen draws the three modules, and he taps one to see what it is
and what it does: the next one shows its cost and a Build button, a later one
says which module to build first, and a built one says it is built. Only the
mine claims an effect. Below the details, one line says what the mine digs
for every problem solved at that place (or will dig, once built), and, where a
ship needs this base, which ship it is and whether it is built. A Mine here
button goes to the Mine, and once the base is finished and its ship is not
built yet, a Go to Shipyard button goes to the Shipyard.

### Character and suits

He has a character, drawn in SVG, shown on the mission screen. Space suits
are bought with ore and change its look: colour and shape swaps on the one
drawing. One suit is free at the start.

### Helpers (pets)

Small alien helpers, bought with ore. Each does one of two things:

- adds a little to the ore earned for a correct problem; or
- trickles in a very small amount of ore on its own.

Limits *(my call)*: the trickle runs only while the game is open, and in one
sitting all helpers together trickle no more than three solved problems would
pay. The per-problem bonus from all helpers together stays under half of what
the problem itself pays.
Helpers are invented and need no "Imagined" badge, since nothing presents
them as fact.

## Lessons

Mine offers four methods: number line, disk table, break apart, number bonds.
Count up stays where it is today, a choice inside the number line when
subtracting.

Which Eureka Math² module each lesson belongs to is planned in "Module structure" in `2026-11-19-math-game-design.md`.

A lesson is one guided problem. There is one for each method and operation,
because the steps differ, plus one for count up and one for break apart
taking away with regrouping: ten in all.

- The problem is fixed, chosen to show the method well.
- Each step has one line telling him what to do. He does the step himself in
  the real tool; the existing checker decides when it is done and the next
  line appears. Which line to show for a given state of the problem is a pure
  function, so it can be tested.
- It pays ore like any problem.

Each lesson is taught in the tutorial once it is due: not done yet, and its
curriculum module's stop reached (Module 1 the Moon, Module 2 Mars, Module 4
Psyche; see Module structure in the game design). A stop counts as reached
once it or any place after it is. Lessons come one at a time, in a fixed
order, Module 1's first: number line adding and taking away, then break apart
adding and taking away (Module 1); then number line count up, disk table
adding and taking away, break apart taking away with regrouping, and number
bonds adding and taking away (Module 2); then number line adding and taking
away by hundreds and then tens, `numberline:hundreds+` and
`numberline:hundreds-` (Module 4, Topic A). So a new player learns the four
Module 1 lessons after the opening story's three scenes and before the
Mission screen, and the six Module 2 lessons the first time he reaches Mars.
Reaching Psyche adds Module 4's two lessons, after a one-panel story break
that stands in until Psyche gets its own (#521).

- Each tutorial problem opens on a ready screen: the lesson's problem, one line
  read aloud by its speaker button, and one Start button that opens the
  lesson's tool on the lesson's own problem. There is no method to choose. The
  line is announced to a screen reader.
- While every place a save has reached is the Moon, the line is the lesson's
  job getting the rocket ready on Earth, for example
  "Your rocket needs fuel. Hop along the number line to find the fuel cans."
  The screen also shows the rocket on Earth beside a fuel gauge of four
  cells, one per Module 1 lesson, one cell fuller for each done. A screen
  reader hears the picture as "Getting the rocket ready: 1 of 4 steps done";
  only the line is announced.
- A save that has been past the Moon gets a plain line naming the tool, such
  as "Solve this one on the number line.", with no rocket, gauge or arrival.
- The count-up lesson opens in count-up mode, and its line says to count up.
  Its plain line is "Count up on the number line to solve this one."
- After the flight to Mars and its fact card's OK, a save that has not done
  the Module 2 lessons gets them one after another, each on a ready screen
  with its plain line, such as "Solve this one with the disk table.", and no
  rocket or gauge. The arrival never plays after them.
- Solving the lesson, or pressing Skip in it, records the lesson and goes on
  to the next lesson due, and after the last one to the Mission screen;
  for a save that has reached only the Moon, the last Module 1 lesson plays
  the arrival panels first. The arrival plays only from that Next or Skip, so a
  player who leaves before pressing it sees it again only through "Watch the
  story". There is no button to skip the whole tutorial.
- Home during the tutorial, on the ready screen or the lesson's own screen,
  goes to the start screen, and so does the grown-ups page's Home. Pressing
  Play again resumes at the first lesson due, without the story again.
- The lessons done and the places reached are the tutorial's progress, so
  nothing new is saved. A save that has done every lesson never sees it; an
  older save that has done some gets only the missing ones that are due.
- Every way into the game goes through the Mission screen, and it shows the
  tutorial instead while a lesson is due, so free play waits for the
  tutorial.

In Mine, picking a method always opens the problem dealt, and choosing count up
keeps the current problem: neither starts a lesson. Break apart there still
turns down regrouped take-aways until Mars, where the tutorial teaches the
regrouped lesson.
A lesson can be replayed from the Show me how button on the tool: it teaches on
the lesson's own problem, and its Skip comes back to the problem he was on.

This also serves as the "worked example on request" from the first design.

## Number line hop entry

The `+100`, `+10` and `+1` buttons go. He always takes one big hop per place
(the hundreds, then the tens, then the ones), so every hop is a custom
amount. There is no tap to start a hop: the keypad asks for the hop's size as
soon as the number line opens, and again after each hop lands. He types the
size, then types where the hop lands. The Hop button for direction stays. All
the hop rules stay as they are.

## Saved progress

Still one `localStorage` entry. It gains: ore by kind, ships built, where he
is, places reached, base modules by place, suits owned and the one worn,
helpers owned, lessons done.

How this save maps onto Eureka Math² modules and topics, losing nothing, is planned in "Module structure" in `2026-11-19-math-game-design.md`.

The save is still one entry. A separate key, `space-math-story-seen`, records
only that the opening story was shown, so writing it never touches the save.
The ending needs no key of its own: reaching Andromeda Dream is the record, so a
save that got there before the ending existed counts as done too.

The format is upgraded **once, early**, in a single issue that adds every
field below and carries his existing ore, level, streak and slips over, the
ore as iron. Later epics fill those fields in rather than changing the format
again. Unreadable data still starts him fresh and tells him so.

| Field | Shape | Fresh value |
|---|---|---|
| `ore` | `{ iron, ice, methane }`, whole numbers | all `0` |
| `ships` | list of ship ids | empty |
| `at` | place id | `moon` |
| `reached` | list of place ids | `[moon]` |
| `bases` | `{ placeId: [module ids] }` | empty |
| `suits` | list of suit ids | the free suit |
| `wearing` | suit id | the free suit |
| `helpers` | list of helper ids | empty |
| `lessons` | list of lesson ids done, such as `bonds:+` or `numberline:countup` | empty |

An id the game no longer knows is dropped on load rather than failing the
whole save.

## Epics, in order

Each epic is one GitHub issue that the factory splits into the smallest
sub-issues it can.

1. **Thin loop.** Hop entry change; save format upgrade; world data and rules
   for iron, Scout, Moon and Mars; mission screen; Mine with method choice;
   shipyard; map with fact cards. After this he can play the real game.
2. **Lessons.** Ten, one per method and operation plus count up and break
   apart taking away with regrouping, taught in a tutorial before free play.
3. **Wider solar system.** Ice and methane; Hauler and Cruiser; Psyche,
   Europa, Titan, Pluto.
4. **Bases.** Modules and the mine bonus.
5. **Character and suits.**
6. **Helpers.**
7. **Read aloud.** The speaker button from the first design, on fact cards,
   lessons and messages.
8. **The stars and beyond.** Starship and mega ship; the two exoplanets and
   the imagined Andromeda planet, with the "Imagined" badge.

Epics 2 to 8 may be reordered after he has played epic 1.

## Later

- **Civilizations and trading.** On some far places he finds a civilization
  (imagined, and badged so) and trades ore for things. This is where a shop
  returns. Not designed yet.
- A fourth ore.

## Changes to the first design

- Story mode's five hand-written chapters are replaced by this open world.
- The shop is replaced by the shipyard, bases and suits, and returns later as
  trading.
- "Teaching the methods from scratch" was a non-goal; short lessons are now
  wanted.
- "He picks the tool" in arcade becomes "he picks the method after seeing the
  problem". The old tool-first screen survives as Practice.
- The number line's quick-hop buttons are removed.

## Deployment

The game ships as a container the owner runs himself. One issue, outside the
epics and independent of them:

- A `Dockerfile` that serves the static files (`index.html`, `style.css`,
  `src/`) from a small stock web server image, and nothing else: no tests,
  docs or factory files in the image.
- A `docker-compose.yml` that builds and runs it on a port the owner can
  change.
- Instructions in `AGENTS.md` for building and starting it with Docker
  Compose.

The stock server image is the only thing the project pulls in from outside;
the page itself still loads nothing over the network.

## Open, for the owner

- **The web address he plays at.** Saved progress belongs to the address.
  It must be fixed before he plays for real, or he loses everything on a
  move. The factory cannot decide this.

## Left to the builder

- File layout, screen layout, colours, the drawings themselves.
- Ore costs and bonus sizes, within the limits above.
- Which facts to use for each place, provided each is true and its source is
  recorded.
- The wording of lessons and messages: short, plain, readable by a
  second-grader.
