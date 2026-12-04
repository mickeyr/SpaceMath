# Space Math

A single-page browser game for practising second-grade addition and
subtraction. Static files, no build step, no dependencies. Game rules are in
`src/*.js`, views in `src/ui/`, styles in `style.css`, tests in `tests/`.
Screens live in `src/main.js`: a new screen is one screen function that draws
through `show` plus one entry in the Mission button list, `MISSION_BUTTONS`.
`show` moves keyboard focus to the new screen's `h1`, else its `p.problem`,
else its first enabled button, but not on the first draw of a page load. A
screen that needs a different target focuses it after `show` returns, as
`showStory`, `showFlight`, `buildHere` and `backToBlock` do.
`show`, and `backToBlock` for a block's name, focus a heading or problem line
through `focusText`, which wraps its words in one `span.focus-text`, and
`style.css` draws the gold `:focus-visible` ring on that span. When the words
wrap, `focusText` sets the span's width to the widest line (`widestLine` in
`src/ui/focus-text.js`), clears it on blur and refits it on resize.
Every button and link on the play screen gets the gold `:focus-visible` ring
from the `.play` rules in `style.css`, with a smaller offset where buttons sit
close together or near the edge of the screen, so a new play-screen button
gets the ring without a rule of its own.
The links in the "How each method works" cards get the same ring from
`.method .how:focus-visible` in `style.css`, offset 3px because they sit 8px
apart. `.home > .home-button:focus-visible` rings the Home button on every
`.home` screen the same way, offset 3px so the ring stays on screen and clear
of the line below. `.home :is(button, a):focus-visible` gives every other
button and link on a `.home` screen the same ring at 3px, so a new one needs no
rule of its own; smaller offsets apply where the Mission screen's buttons sit
closer, and the Base slots ring gold inside the slot. `.home :is(button, a)`
also sets an 8px `scroll-margin`, so Tab scrolls a focused button or link far
enough to show its whole ring, and a new `.home` button or link gets that room
without a rule of its own. The card links' words and names come from `curriculumLinks` in
`src/curriculum.js`, and each name ends with the new-tab cue, "(opens in a new
tab)", and each link shows the new-tab marker. Before the links, each card's
Eureka Math² module and topic line is its entry's `taught` in
`src/curriculum.js`, taken from `docs/research/eureka-math-squared-grade-2.md`,
followed in the same paragraph by `SHEET_NOTE`. The first link is the original
Eureka Math edition's tip sheet and says so in its words, "Original Eureka Math
tip sheet (PDF)".
On the play screen, `solved` in `play` focuses the solved banner's Next,
without scrolling, because the tool's keypad goes inert or hidden as the
problem is solved; Next ignores a held key's repeats, so they never skip the
banner. Next's `aria-describedby` names the banner's lines by id, so a screen
reader speaks them with the focus move instead of through a live region; a new
banner line gets its own `solved-` id, which adds it there.
`solved` appends a celebration to the banner before Next: the explorer in the
suit being worn, then each owned helper, from `celebration` in
`src/celebration.js`, which also gives each figure its dance (the explorer
hops, the helpers bounce, spin, wobble and float by position), drawn by
`drawCelebration` in `src/ui/celebration-view.js` with a burst of confetti. It
is `aria-hidden`, with no `p` or id, so it adds nothing to Next's
`aria-describedby`, and it takes no taps. It plays over the finished tool and
takes no room: `drawCelebration` places and sizes it, again whenever the tool
or its drawings change size, in the largest space `celebrationBox` finds clear
of the banner's lines, Next and the child's work (on the open number line its
numbers and hop sizes; under the other tools every drawing, the written
problem and every word in the tool). Its motion lives in the reduced-motion
block in `style.css`, where the confetti is drawn only to burst and fade, and
it is hidden wherever a figure would be drawn under 40px tall.
`guardDoubleTap` in `src/ui/double-tap.js`, installed once in `src/main.js`,
cancels a quick second single-finger tap on `.play` so iPad Safari can't
double-tap zoom, and presses the tapped button or link itself, so a new
play-screen button needs nothing of its own; a new play-screen control that
acts on anything other than `click` or pointer events must be checked against
it. It hears each lift on the touched element, not the document, because
Place value disks redraws a touched column before its `touchend`.
`guardPinch` in `src/ui/zoom.js`, installed once in `src/main.js`, cancels
Safari's pinch gesture on every screen unless the page is already zoomed in
(`isZoomed`: `visualViewport.scale` above `1 + ZOOM_TOLERANCE`), and while it
is zoomed sets `zoomed` on the root so `.zoomed .play` in `style.css` lets
pinch through, so a zoomed child can pinch back to normal size; it re-checks
on each visual viewport `resize`.
A tool view whose redraw rebuilds or moves its keypad puts focus back on the
keypad's `1`, without scrolling, when the keypad held focus; on Place value
disks, focus on the action button stays on the redrawn button, or goes to the
keypad when "Count it" opens it. Each keypad cancels the repeats of a held Enter
(`heldEnter` in `src/ui/keypad.js`), so holding Enter on ✓ submits once and
types nothing into the next answer, while a fresh press of Enter still acts.
A hardware keyboard's digit keys, Backspace and Enter act on the one usable
keypad on the page (no `hidden` or `inert` attribute on itself or an ancestor),
through `keypadKey` in `src/keys.js` and the single page-wide listener in
`src/ui/keypad.js`. Enter on the keypad's own digit or ⌫ key checks the answer
like ✓ (Space still presses that key). A control given `shareEnter` from
`src/ui/keypad.js`, such as the open number line's Hop button, keeps focus while
the child types, so Enter on it checks a typed number like ✓ and, with nothing
typed, presses it; its held Enter presses it once. On any other focused button
or link Enter is left to it. No key acts with Ctrl, Alt or Command held or with
focus in a text field.
Place value disks' keyboard and switch controls come from `diskControls` and
`moveDisk` in `src/disks.js`; they are hidden until one has focus. Where a
column fits two side by side they then show over their columns; otherwise only
the focused column's controls show, beside the chart, with that column
outlined in gold (`fit` in `src/ui/disks-view.js`); in the layout with the
written problem beside the chart they stand at the top of the chart's box,
over the free space above the written problem, where `besidePlace` finds
room; on a sideways window 600px wide or less with the keypad open, where
the strip would draw the column headings under 14px, the focused stack
stands at the top of the chart's box over the written problem instead
(`overWritten`). The chart has two
drawings, `TALL` (ten-frames two across) and `WIDE` (five across): `fit`
takes `WIDE` only on upright phones 320–500px wide and 450–600px tall (the
view's `short` query) where `drawingFor` finds it draws larger disks, and
the wide drawing's controls always stand beside it. Focus stays on the
pressed control, and each press is announced through `#announcer`: the column
counts from `countsLine`, which in subtraction after the first number is built
also gives each column's "took N of M" tally. A refused press announces its
refusal instead. The drawing's label uses the same line. In taking away, the
line beside the table comes from `placeCheck` in `src/disks.js` through
`promptLine`: the lowest place with something still to take, whether it has
enough, and the unbundle to make when it doesn't. A take from a place with too
few is refused `not-enough`, naming that unbundle. `pressLine` adds that line
after the counts on an accepted unbundle, and on a take that leaves no place
part-way taken, so it finished one (the view doesn't pass the column). `countsLine` and the
controls' names say the places as words ("2 tens", "1 one", "Add a tens
disk"), from `PLACE_WORDS` in `src/disks.js`, while the drawn column headings
keep the short `PLACES` labels `100s`, `10s`, `1s`. Their size is
`labelSize` in `src/ui/disks-view.js`, which `fit` sets on the drawing as
`--dk-label-size`: 30 drawing units, raised to 14px where the drawing is small,
and never wider than a column. The "took N of M" counts get their size and
wording from the drawing's scale the same way, through `tallyFit` in
`src/ui/disks-view.js` (`--dk-tally-size`, and "N of M" or no count where the
words don't fit), so they never go under 14px.
In taking away, where `pressedColumn` in `src/ui/disks-view.js` finds the
drawn disk under 44px, a press anywhere in a column (split at the gap
midpoints by `colAt`, with the outer columns taking the box beside the
drawing) counts as a press on that column's last disk. Once every column has
been taken and the keypad is open (`countBlocker` returns null), a press in
the box beside the drawing counts as no press.
The page opens on the start screen, `showStart` in `src/main.js`. Its lines
come from `startScreen` in `src/start.js`, and its backdrop is `drawSpace` in
`src/ui/space-view.js`, kept apart there for other screens to reuse. The start
screen and the Mission screen both show the mission line from `missionLine` in
`src/story.js`. Story text (the `STORY` and `ENDING` panels, the `BREAKS`
panels, the `READY` lines, Module 1's, Module 2's and Module 4's, the mission line, the done
mission and story lines and the story moments in `src/story.js`) is plain
fiction with no "Imagined" badge and is read aloud as written.
`showStory` in `src/main.js` plays the opening story, a module's story break
and the ending, and `missionDone` in `src/story.js` decides the done lines and
the start screen's "Watch the ending" button. A new player's opening is woven into the tutorial:
Play shows the three opening scenes (`OPENING`): asleep in bed, the signal
on the computer, and the run out to the rocket with an empty fuel gauge. Then
each tutorial problem is a job getting the rocket ready on Earth, and the
five animated arrival scenes (`ARRIVAL`: `liftoff`, `flight`, `landing`,
`radio` and `orders`) play when the last Module 1 lesson is finished. `OPENING` and
`ARRIVAL` are cut from `STORY` around the `ready` panel by `cutAtReady` in
`src/story.js`, which throws at load if `STORY` has no `ready` panel, the arrival as every
panel after it, so "Watch the story" replays the same words: all nine panels,
with the `ready` panel (the rocket and a full fuel gauge) standing in for the
problems, then the break of each stop reached, in travel order
(`storyReplay` in `src/tutorial.js`). The kid in the opening is drawn with
`drawExplorer` in the chosen suit, and the bedroom comes from `roomMarkup` in
`src/ui/story-view.js`.
`onTrip` in `src/tutorial.js` decides whether a save gets the story: only while
every place it has reached is the Moon, so only Module 1's lessons are taught on
the trip. On the trip each tutorial ready screen shows its lesson's `READY` line
(`src/story.js`, keyed by lesson id, one for each lesson) and the fuel
gauge, `drawReady` in `src/ui/story-view.js`, one cell fuller for each Module 1
lesson done; the gauge's drawing is the pure `gaugeMarkup`, one cell per
Module 1 lesson (`TRIP_LESSONS` in `src/tutorial.js`) inside a tank whose shape
matches the `.ready-gauge` `aspect-ratio` in `style.css`. A ready screen shows
its lesson's `READY` line while the farthest place reached is its module's stop,
so Mars ready screens show Module 2's lines and Psyche ready screens Module 4's
(with no gauge), and otherwise a plain line naming the tool; only the trip
shows the gauge.
The first landing on a later module's stop plays its story break, the panels in
`BREAKS` in `src/story.js` keyed by module number, after the fact card's OK and
before its first ready screen: `breakOnArrival` in `src/tutorial.js` decides it,
from the place's module (`stopModule` in `src/topics.js`) and the progress before the flight, as `endingOnArrival` decides the ending, so
nothing is saved for it. `checkStory` in `src/tutorial.js` throws at load when a
lesson has no `READY` line or a module with lessons whose stop is not
`START_PLACE` has no `BREAKS` entry, so a new module's stop needs its `BREAKS`
panels, each with a picture in `DRAW` in `src/ui/story-view.js`, and its
lessons' `READY` lines once it has lessons. `BREAKS[4]`, Psyche's, is one
stand-in panel, `even-bigger`, whose `DRAW` entry is the `flight` picture's
own function and whose `.story-panel-even-bigger` rules sit beside every
`.story-panel-flight` rule in `style.css`, until #521 gives Psyche its own
break.
Every speaker button is named by `speakerLabel` in `src/speech.js`: "Read
aloud: " plus the first four words its line shows. A caller whose spoken words
differ from the shown words passes the shown words as `speakerButton`'s second
argument, and a line rewritten in place under the same button calls
`nameSpeaker`.
Sound effects live in `src/sound.js`: `EFFECTS` holds each effect's notes,
`VOLUME` is the one level for all of them, and `makeSounds` makes the player.
A note with an optional `to` slides its pitch from `freq` to `to` by its end.
`src/main.js` makes the page's one `sounds` and unlocks its audio from
capture-phase `pointerdown`, `pointerup` and `keydown` listeners on
`document`, because iPad Safari starts audio only inside a tap or key press.
A new effect is one `EFFECTS` entry plus one `sounds?.play('<name>')` call.
A story scene's effect is one `EFFECTS` entry named for the scene's panel id
plus that id in `sceneSound`'s list in `src/sound.js`: `showStory` plays it
for every scene it draws and stops it when the scene is left. `showFlight`
plays `liftoff` and stops it when the flight ends.
Effects never play over read-aloud: `play` skips while `isSpeaking` in
`src/ui/speaker-view.js` is true, and `onSpeechStart` stops a sounding effect.
The save's `sound` field (on unless saved `false`) turns them off, set by the
"Sound effects" switch on the grown-ups page and by the start screen's music
note switch beside "For grown-ups", both through `flipSound` in `src/main.js`;
the start screen's picture is `soundMark` in `src/ui/sound-view.js`, never a
speaker, so it can't be taken for a read-aloud button.
`tripArrives` decides when Next or Skip plays `ARRIVAL` instead of going
straight on, so the arrival plays only when the last Module 1 lesson is
finished on the trip, and never after a later module's lessons. New
animations go inside the `prefers-reduced-motion: no-preference` block in
`style.css`, so a device that asks for reduced motion gets none. An animated
scene's resting style, the one reduced motion sees, is its finished still
picture, and its animation ends on that picture or loops through it.
The Mission screen's next goal comes from `nextGoal` in `src/goal.js`, and a
screen reader hears it through the `#announcer` live region in `index.html`.
Hyphenated words in the Mission button labels and the goal text are kept on
one line by `wholeWordParts` in `src/ui/whole-word.js` (`span.whole-word`), so
new hyphenated screen text on the Mission screen reuses it.
The Mission screen's explorer drawing sits in `.mission-drawing`, which takes
the height left over and hides the drawing when that row is under 40px tall.
The Base screen's words and state come from `baseScreen` in `src/base.js`, and
its drawing from `src/ui/base-view.js`.
The Wardrobe screen's words and state come from `wardrobeScreen` in
`src/wardrobe.js`, and its drawings from `drawExplorer` in
`src/ui/explorer-view.js`.
The Helpers screen's words and state come from `helpersScreen` in
`src/helpers.js`, and its drawings from `drawHelper` in
`src/ui/helper-view.js`, where a new helper needs a look.
Break apart (`src/ui/breakapart-view.js`) and number bond
(`src/ui/bonds-view.js`) draw their tree twice, a wide and a compact layout,
and `style.css` shows the compact one wherever the wide one's text measured
under 14px: on sideways windows 647px wide or less or 421px tall or less, on
sideways windows 501px tall or more that are 725px wide or less or 540px tall
or less, on upright windows narrower than 462px, on upright windows 462-500px
wide up to 588px tall or 601-838px tall, on upright windows 501-600px wide up
to 857px tall, and on upright windows over 600px wide up to 908px tall.
Each tree's geometry is the pure `treeShape` (break apart) or
`bondShape` (bonds), which takes a problem, a layout and the number filled in
and is pinned by `tests/breakapart-view.test.js` and `tests/bonds-view.test.js`.
In a take-away that regroups, `newTree` in `src/breakapart.js` marks the first
number's parts as `units` steps that want a count (4 and 12 for 52 − 17),
drawn as boxes holding the count over its word, and `unitForm` says them as
words ("4 tens and 12 ones") with `placeWord` from `src/disks.js`, so there is
no other list of place words.
The labels above the open number line's hops are placed by `hopLabels` in
`src/ui/numberline-view.js`, which moves a colliding label up, or sideways over
its own arc, and its boxes assume the 32px `.nl-hop-label` font.
The open number line's direction button takes its face, name and spoken words
from `hopWay` in `src/ui/numberline-view.js`. It sits in `.nl-pad`, in the typed
number display's row, left of the display, in every layout. It is made once,
so a press keeps focus on it, and each press is announced through
`#announcer`. It shares the keypad's Enter (`shareEnter`): with a number typed
Enter checks it, and a held Enter turns the hop around once. The gold arrow on the line comes from `wayArrow`, and the head
on a pending hop from `arrowHead`. `wayHint` in `src/lessons.js` reads the
lessons' own wrong-way and past steps and words, and gives both the button's
ring (`nl-nudge`) and, outside a lesson (the view's `hintWay` option), the
message line's words. It reads the by-place lessons' words (`numberline:+`,
`numberline:-`, or `numberline:countup` counting up), so a free-play hint names
no number.
Mine deals through `dealProblem(progress)` by the place the player is at,
`progress.at`, and his current topic, `progress.topic`, as
the design's "Where he is / Mine deals" table says: the current topic at its
own module's stop, a later one or a review place, and review at the stop of a
finished module, or everywhere once every topic is finished (`topic` is
`null`). The place's stop and each topic's rule are
in `src/topics.js` (`STOPS` and `RULES`, from the design's Module structure),
so a new place needs its stop there. `STOPS` is the game's one stops table:
the tutorial's `MODULE_STOPS` and `stopModule` come from it.
`dealProblem` also takes and returns the sitting's count of current-topic
deals, kept in `src/main.js` from page load and never saved; review deals
leave it alone. Every tenth (`PREVIEW_EVERY` in `src/mine.js`) is an easy
preview of the next module from `previewProblem` in `src/topics.js`, picked by
the current topic's module (none from Module 4), with no topic, so a preview
never counts toward a topic. A Mine problem's play screen shows the
deal's label, which follows the deal (`Module 1 ·`, `Module 2, Topic B ·`
from `topicLabel` for the current topic, `Review ·` for review, `Preview ·`
for a preview), before the ore, in `span.mine-label`, which every Mine bar
rule in `style.css` names; a Practice problem's shows `topicLabel` of the
picked topic there too, and a lesson's shows the ore part alone. Practice's
Topic choice offers `reachedTopics(progress.topic)` (`src/topics.js`),
starting on the last, and deals through `practiceProblem` in `src/mine.js`,
which draws from the picked topic until the picked tool can show the problem;
the pick never changes the save, and `practicePick` in `src/topics.js` keeps
it while he has reached it and falls back to the current topic once a
grown-up moves him back past it. The grown-ups page's "Module and topic"
setting sits under its sound switch: a line from `topicSettingLine` in
`src/topics.js` and one button per topic in `TOPICS`, drawn through `choice`
in `src/main.js`, which takes the screen it redraws. A press sets the topic
through `setTopic` in `src/progress.js` (the topic with a count of 0, nothing
else) and saves at once. A choice row
of six or more buttons, the Topic row or the grown-ups setting, has its own
`.choice-row:has(> :nth-child(6))` rules in `style.css`: one row from 584px
wide, two rows of five below that, with the Practice screen tightened so
Start stays wherever five levels left it on screen. The saved `level` is no
longer read or changed. The count toward finishing a topic lives in `recordSolve` in
`src/progress.js`: `TOPIC_SOLVES` (10) first-try solves move him to the next
topic and reset `topicSolves` to 0. Only a Mine problem dealt from the current
topic counts, through `play`'s `topic` option: never review, a preview,
Practice, a lesson, or a problem whose Show me how was opened. Which method can show a problem is
decided by `cantShow` in `src/mine.js`, so a new tool adds its entry there.
The method buttons' names are `METHOD_LABELS` in `src/mine.js`, so a new tool
adds its label there too. They are the Eureka Math² names (Open number line,
Place value disks, Break apart, Number bond), from the "Tool:" rows of
`docs/research/eureka-math-squared-grade-2.md`. What tapping a method in Mine
opens is `pickMethod` in `src/mine.js`: always the dealt problem (or a
`cantShow` refusal), never a lesson.

Lessons live in `src/lessons.js`. A new lesson is one `LESSON_DATA` entry (its
id must be in `LESSONS` in `src/world.js`) plus its wording, one line per step,
plus its place in `TUTORIAL` in `src/tutorial.js`, among its module's lessons.
The entry names its curriculum module (`module`), the only place a lesson's
module is said.
A new tool adds its step reader to `STEP_READERS` and calls `onStep` from its
view. `play()` in `src/main.js` shows the instruction line, Skip and Show me
how. During a lesson the open number line hides its Count back / Count up choice
(`canChooseMode`), because a lesson teaches one method.
Every lesson is taught in the tutorial once it is due: not done, and its
module's stop reached. `MODULE_STOPS`, from the one stops table `STOPS` in
`src/topics.js`, gives each module's stop (Module 1 the Moon, Module 2 Mars,
Module 4 Psyche), and a stop counts as reached once it or any later place in
`PLACES` is. So a new save learns Module 1's lessons on the trip, Module 2's
after first reaching Mars and Module 4's (`numberline:hundreds+` and
`numberline:hundreds-`, 440 + 240 and 760 − 230) after first reaching Psyche,
`TUTORIAL` order putting an earlier module's lessons
first. `showMission` in `src/main.js` draws `showTutorial` instead while
`nextTutorial` (`src/tutorial.js`) finds a lesson due, so every way into the
game passes through it. Each tutorial
problem gets a ready screen whose words and state come from `tutorialScreen`
in `src/tutorial.js`: the problem, the gauge on the trip, the line with its
speaker button, and `Start`, which opens the lesson's tool on the lesson's own
problem through `play`, with no method to choose. Home during the tutorial
goes to the start screen, and so does the grown-ups page's Home while a
lesson is due (`grownUpsHome` in `src/tutorial.js`).
Show me how replays a lesson chosen by tool, operation, mode and, where the
entry says so with `regroups`, whether the problem regroups, and with
`benchmark`, whether `benchmarkPath` suits it (`lessonFor` in
`src/lessons.js`). It offers only a lesson of a module whose stop the save has
reached (`hasReached` in `src/topics.js`, which the tutorial uses too), so
before Mars a problem the path suits gets the by-place lesson, and a tool or
mode with no Module 1 lesson offers no Show me how. The two benchmark lessons, `numberline:benchmark+` and
`numberline:benchmark-`, teach the hop past a round number and the small hop
back on problems `benchmarkPath` suits, while `numberline:+` and
`numberline:-` teach by place; `numberLineStep` suggests the path's next hop
while the hops so far follow it.
A `LESSON_DATA` entry may name a `topic` of its own module (`checkTopics` in
`src/lessons.js` throws at load otherwise): it teaches the problems that fit
that topic's rule, `fitsTopic` in `src/topics.js`, the same rule Mine deals
by. `lessonFor` offers a reached topic entry only for a problem that fits it,
and then ahead of the entries with no topic, the earliest topic in `TOPICS`
first, so once Psyche is reached a 4A problem on the open number line gets
`numberline:hundreds+` or `numberline:hundreds-`, which hint the hundreds hop
and then the tens, and every other problem the lesson it got before.

The game's design is `docs/design/2026-11-19-math-game-design.md`: who it is
for, its goals and anti-goals, and how each tool and mode should behave. Read
it before changing what the game does.

The ids of places, ships, base modules, suits, helpers, lessons and topics live in `src/world.js`, and the save loader drops any id not listed there, so add new ids there.

## Setup

A fresh checkout needs nothing installed beyond Node (for the tests) and
Python 3 (to serve the files). There are no dependencies and no env files.

[mise](https://mise.jdx.dev/) is optional. `mise.toml` pins Node and Python and
names a task for each command below. In each checkout (the main one and every
job worktree), run `mise trust` and then `mise install` once. `mise tasks`
lists the tasks; each runs from the root of its own checkout.

## Dev server

`python3 -m http.server <port> --bind 127.0.0.1` from the repo root, or
`mise run dev` (port 8090, `PORT=<n> mise run dev` to change it), then open
`http://127.0.0.1:<port>/`. The page talks to no service, so there is no
separate canned preview: progress is kept in the browser's localStorage.

## Deployment

Deploying needs Docker with the Compose plugin. Development and the tests do
not.

From the repo root, `docker compose up -d --build` builds the image and starts
the game at `http://<host>:8080/`. `docker compose down` stops it. After
pulling new code, run `docker compose up -d --build` again. With mise,
`mise run deploy:up` and `mise run deploy:down` run the same two commands.

The host port is `SPACE_MATH_PORT` (default `8080`). Set it inline,
`SPACE_MATH_PORT=9000 docker compose up -d --build`, or in a `.env` file next
to `docker-compose.yml`.

Saved progress lives in the browser and belongs to the exact web address:
scheme (http or https), host name and port. Pick the address before the player
starts and never change it afterwards. Changing any part of it starts the
player over with empty progress.

The image holds only `index.html`, `style.css`, `src/` and `nginx.conf`, served
by a pinned stock nginx image (`Dockerfile`). The page itself loads nothing
from the network. The build stamps a hash of the game's files into the image's
copy of `index.html`, so the page loads `./<hash>/style.css` and
`./<hash>/src/main.js`; `nginx.conf` serves those versioned paths with a
one-year immutable lifetime, and the page and the unversioned paths with
`Cache-Control: no-cache`, so a device picks up a new deploy on its next load.
`nginx.conf` listens on port 80 over both IPv4 and IPv6, as the stock config
did. The build then serves the page once and fails if the stamp, those headers
or either listener is wrong. The page address, and so saved progress, does not change. Local
development (`python3 -m http.server`) is untouched: it serves the files as
checked in. `tests/image.test.js` pins what the stamp relies on.

Every push to `main`, merged PRs included, runs `.gitea/workflows/build.yml`
on Gitea: the tests, then a build of `git.mroberts.dev/spacemath/spacemath`
that must serve the game before it is pushed as `:<commit>` and `:latest`,
then a redeploy of the `spacemath` service at https://spacemath.mroberts.dev/.
The home-lab repo runs that compose stack and sets the repo's secrets
(`REGISTRY_TOKEN`, `SSH_DEPLOY_KEY`, `DEPLOY_KNOWN_HOSTS`, `DEPLOY_TARGET`).
The deploy key can only redeploy `spacemath`: the host decides what it runs,
so the deploy step only connects.

## Validation

`bash factory/checks.sh` (or `mise run check`), which runs
`node --test "tests/*.test.js"`. There is no lint, typecheck or build. The
factory's own tests are `mise run test:factory` (see Software factory).

A lesson entry may name an open number line `mode`: the count-up lesson, `numberline:countup`, is read by `countUpStep`, and the tutorial opens it in count-up mode with the mode choice hidden. Choosing count up in a Mine problem (the view's `onMode`) only changes which lesson Show me how offers.

## Software factory

`/factory run` builds every open issue labeled `factory` through
intake → spec → build → gate → review → approve, one PR per issue. State is in
`factory/jobs/` (gitignored); `factory/bin/job` is its only writer. Checks:
`factory/checks.sh`, run by the gate (`factory/bin/gate <job-id>`), which then
runs the integration tests for the branch's changed integration test files
(`integration.paths` and `integration.command` in `factory/config.json`; one
command for every platform, or one each for `linux`, `macos` and `windows`). Dashboard: `python3 -m http.server 8000 --bind 127.0.0.1 --directory factory`,
then open http://127.0.0.1:8000/dashboard.html. `mise run dashboard:start`
starts that dashboard in the background instead (`PORT=<n>` to change the port)
and `mise run dashboard:stop` stops it; their pid and log live in `.run/`
(gitignored). Tests of the factory itself:
`python3 -m unittest discover -s factory/tests` (or `mise run test:factory`).

The repository is on Gitea (https://git.mroberts.dev/mroberts/SpaceMath). The
cloud-session setup in `factory/CLOUD.md` needs GitHub, so it does not apply
here.

Each job works in its own git worktree, a full checkout of the repo at
`.worktrees/<job-id>` (gitignored). A tool run from the repo root that doesn't
read `.gitignore` sees those copies too; exclude `.worktrees/` in its config.

The factory reaches GitHub or Gitea (`forge` in `factory/config.json`) only
through `factory/bin/job`: `gh api` on REST paths for GitHub, because Claude
Code cloud sessions refuse GraphQL, and the REST API with `GITEA_TOKEN` for
Gitea. With
`FACTORY_STATE_BRANCH=factory-state` set, every save also publishes the job's
`job.json` and `*.md` files to that branch; follow a factory running elsewhere
with `FACTORY_STATE_BRANCH=factory-state factory/bin/store serve` (or
`mise run dashboard:follow`) and http://127.0.0.1:8001/dashboard.html.
