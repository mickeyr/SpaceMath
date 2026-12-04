import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOVES } from '../src/celebration.js';

const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8');

// Rules outside every @media or other block, as selector and declarations.
function topLevelRules(text) {
  const source = text.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [];
  let depth = 0;
  let start = 0;
  let selector = '';
  for (let i = 0; i < source.length; i++) {
    if (source[i] === '{') {
      if (depth === 0) {
        selector = source.slice(start, i).trim();
        start = i + 1;
      }
      depth++;
    } else if (source[i] === '}') {
      depth--;
      if (depth === 0) {
        rules.push({ selector, body: source.slice(start, i) });
        start = i + 1;
      }
    }
  }
  return rules;
}

test('the Home button on a .home screen gets the gold focus ring, on screen and clear of the line below', () => {
  const rules = topLevelRules(css).filter((r) => r.selector === '.home > .home-button:focus-visible');
  assert.equal(rules.length, 1);
  const declarations = rules[0].body.split(';').map((d) => d.trim().replace(/\s+/g, ' '));
  assert.ok(declarations.includes('outline: 4px solid var(--gold)'));
  const offset = declarations.find((d) => d.startsWith('outline-offset:'));
  const px = /^outline-offset: (\d+)px$/.exec(offset ?? '');
  assert.ok(px, `outline-offset should be whole px, got ${offset}`);
  assert.ok(Number(px[1]) <= 8, `a 4px ring plus ${px[1]}px reaches past 12px`);
});

// Every style rule, as its @media query (null outside one), selector and declarations. Rules in other blocks, such as
// @container or @keyframes, are left out.
function mediaRules(text) {
  const rules = [];
  for (const { selector, body } of topLevelRules(text)) {
    if (!selector.startsWith('@')) rules.push({ media: null, selector, body });
    else if (selector.startsWith('@media')) {
      const media = selector.slice('@media'.length).trim();
      for (const inner of topLevelRules(body)) {
        if (!inner.selector.startsWith('@')) rules.push({ media, ...inner });
      }
    }
  }
  return rules;
}

// Only the features style.css uses: any other, such as prefers-reduced-motion, counts as not matching.
function matches(media, width, height) {
  return media.split(',').some((query) => query.trim().split(/\s+and\s+/).every((part) => {
    const feature = /^\((min|max)-(width|height):\s*(\d+)px\)$/.exec(part);
    if (feature) {
      const size = feature[2] === 'width' ? width : height;
      return feature[1] === 'min' ? size >= Number(feature[3]) : size <= Number(feature[3]);
    }
    const orientation = /^\(orientation:\s*(landscape|portrait)\)$/.exec(part);
    if (orientation) return (width > height) === (orientation[1] === 'landscape');
    return false;
  }));
}

// Commas inside :is() or :has() don't split the list.
function selectorItems(selector) {
  const items = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i++) {
    if (selector[i] === '(') depth++;
    else if (selector[i] === ')') depth--;
    else if (selector[i] === ',' && depth === 0) {
      items.push(selector.slice(start, i).trim());
      start = i + 1;
    }
  }
  return [...items, selector.slice(start).trim()];
}

// The --key a plain .ba or .nb, outside a lesson, gets in a window this size: the last matching rule that sets it on the
// tool itself, else the last that sets it on :root, which the tool inherits.
function toolKey(tool, width, height) {
  let own = null;
  let root = null;
  for (const { media, selector, body } of mediaRules(css)) {
    if (media !== null && !matches(media, width, height)) continue;
    const key = /(?:^|;)\s*--key:\s*([^;]+?)\s*(?:;|$)/.exec(body);
    if (!key) continue;
    const items = selectorItems(selector);
    if (items.includes(tool)) own = key[1];
    else if (items.includes(':root')) root = key[1];
  }
  return own ?? root;
}

test('break apart and number bonds take the short screen 46px keys on a sideways phone 568-600px wide and 361px tall or more', () => {
  for (const [width, height] of [[568, 361], [568, 400], [568, 449], [568, 450], [600, 361], [600, 449], [600, 450], [600, 500], [600, 599]]) {
    for (const tool of ['.ba', '.nb']) assert.equal(toolKey(tool, width, height), '46px', `${tool} at ${width}x${height}`);
  }
});

test('break apart and number bonds keep their pad on the bottom edge on a sideways phone 568-600px wide and 361px tall or more', () => {
  const bottom = ['align-self: safe end'];
  for (const [width, height] of [[568, 361], [568, 450], [600, 450], [600, 500], [600, 599]]) {
    assert.ok(declares(':is(.ba, .nb) .ba-pad', bottom, width, height), `${width}x${height}`);
  }
  for (const [width, height] of [[640, 480], [390, 844]]) {
    assert.ok(!declares(':is(.ba, .nb) .ba-pad', bottom, width, height), `${width}x${height}`);
  }
});

test('break apart and number bonds make the number display as tall as a key on a sideways phone 568-600px wide from 361px tall and on every window 360px tall and under', () => {
  for (const [width, height] of [[568, 361], [568, 449], [568, 450], [568, 500], [600, 500], [600, 501], [600, 599],
    [568, 320], [568, 360], [600, 360], [640, 360], [740, 360], [844, 360]]) {
    for (const property of ['height', 'line-height']) {
      assert.equal(lastValue(':is(.ba, .nb) .keypad-display', property, width, height), 'var(--key)', `${property} at ${width}x${height}`);
    }
    for (const tool of ['.ba', '.nb']) assert.equal(toolKey(tool, width, height), '46px', `${tool} at ${width}x${height}`);
    assert.equal(lastValue('.play:has(.lesson) :is(.ba, .nb) .keypad-display', 'height', width, height), null, `lesson at ${width}x${height}`);
  }
  for (const [width, height] of [[640, 480], [390, 844]]) {
    assert.notEqual(lastValue(':is(.ba, .nb) .keypad-display', 'height', width, height), 'var(--key)', `${width}x${height}`);
  }
});

// The keys grow only at 512px and 576px tall, where a lesson's pad first fits beside the tree, so the pad fits at every
// sideways height and safe alignment never pushes ✓ off the bottom.
test('break apart and number bonds keep their pad on the bottom edge on sideways windows over 600px wide from 361px tall', () => {
  const bottom = ['justify-content: safe flex-end'];
  for (const [width, height] of [[601, 361], [601, 400], [640, 480], [667, 375], [736, 414], [812, 375], [844, 390], [896, 414],
    [601, 500], [601, 501], [800, 505], [601, 511], [640, 511], [601, 512], [1280, 517], [667, 530], [640, 540], [1280, 557],
    [1280, 558], [601, 570], [800, 575], [601, 576], [800, 581], [640, 600], [800, 768], [1024, 768], [1180, 820], [1280, 800],
    [1920, 1080]]) {
    assert.ok(declares(':is(.ba, .nb) .ba-pad', bottom, width, height), `${width}x${height}`);
  }
  for (const [width, height] of [[640, 360], [600, 500], [568, 450], [390, 844], [768, 1024]]) {
    assert.ok(!declares(':is(.ba, .nb) .ba-pad', bottom, width, height), `${width}x${height}`);
  }
});

test('break apart and number bonds keep 56px keys on an upright phone and take 46px on sideways windows 360px tall and under and wider than 600px', () => {
  for (const [width, height] of [[390, 844], [375, 667], [320, 568]]) {
    for (const tool of ['.ba', '.nb']) assert.equal(toolKey(tool, width, height), '56px', `${tool} at ${width}x${height}`);
  }
  for (const [width, height] of [[568, 360], [600, 360], [568, 320], [640, 400]]) {
    for (const tool of ['.ba', '.nb']) assert.equal(toolKey(tool, width, height), '46px', `${tool} at ${width}x${height}`);
  }
});

// Whether one rule that applies in a window this size gives the selector every one of these declarations.
function declares(selector, declarations, width, height) {
  return mediaRules(css).some(({ media, selector: s, body }) => {
    if ((media !== null && !matches(media, width, height)) || !selectorItems(s).includes(selector)) return false;
    const given = body.split(';').map((d) => d.trim().replace(/\s+/g, ' '));
    return declarations.every((d) => given.includes(d));
  });
}

// Upright phones put the number line's keys in a grid area of their own too, two rows of six under the prompt; only the
// sideways layout anchors them to the bottom edge.
test('the number line keys sit at the bottom right on sideways windows 360px tall and under, and break apart and number bonds pack their pad there', () => {
  const bottomRight = ['grid-area: keys', 'align-self: end'];
  for (const [width, height] of [[568, 320], [568, 360], [640, 360], [740, 360]]) {
    assert.ok(declares('.nl .keypad-keys', bottomRight, width, height), `.nl at ${width}x${height}`);
  }
  for (const [width, height] of [[568, 361], [667, 375], [844, 390], [390, 844], [360, 640]]) {
    assert.ok(!declares('.nl .keypad-keys', bottomRight, width, height), `.nl at ${width}x${height}`);
  }
  for (const [width, height] of [[568, 360], [600, 360], [640, 360], [740, 360], [568, 359], [568, 320]]) {
    assert.ok(declares(':is(.ba, .nb) .ba-pad', ['align-self: safe end'], width, height), `.ba-pad at ${width}x${height}`);
  }
});

test('break apart and number bonds draw the compact tree exactly where their pad is packed on sideways windows up to 600px wide', () => {
  const packed = (width, height) => declares(':is(.ba, .nb) .ba-pad', ['align-self: safe end'], width, height);
  const compact = (width, height) => declares('.ba-compact', ['display: block'], width, height);
  const wideHidden = (width, height) => declares('.ba-wide', ['display: none'], width, height);
  for (const width of [568, 584, 600]) {
    for (const height of [320, 340, 359, 360, 361, 400, 449, 450, 500, 599].filter((h) => width >= h)) {
      assert.equal(compact(width, height), packed(width, height), `.ba-compact at ${width}x${height}`);
      assert.equal(wideHidden(width, height), packed(width, height), `.ba-wide at ${width}x${height}`);
    }
  }
  for (const [width, height] of [[568, 320], [568, 360], [568, 361], [568, 449], [600, 449]]) {
    assert.ok(compact(width, height) && wideHidden(width, height), `${width}x${height}`);
  }
  assert.ok(!compact(1280, 800) && !wideHidden(1280, 800), '1280x800');
});

// Measured in headless Chromium with 499 + 499, 999 − 888, 985 − 196 and the lessons: the wide tree's text is under 14px
// up to 421px tall, up to 647px wide when 422-500px tall, and from 501px tall when up to 725px wide or up to 540px tall.
test('break apart and number bonds draw the compact tree on sideways windows over 600px wide where the wide tree\'s text measured under 14px', () => {
  const compact = (width, height) => declares('.ba-compact', ['display: block'], width, height);
  const wideHidden = (width, height) => declares('.ba-wide', ['display: none'], width, height);
  for (const [width, height] of [[601, 400], [640, 360], [640, 480], [667, 375], [736, 414], [740, 360], [812, 375],
    [844, 390], [896, 414], [601, 600], [700, 600], [800, 501], [1024, 501], [648, 421], [1600, 421], [647, 422],
    [647, 500], [725, 501], [725, 700], [726, 540], [1920, 540]]) {
    assert.ok(compact(width, height) && wideHidden(width, height), `${width}x${height}`);
  }
  for (const [width, height] of [[932, 430], [1024, 768], [1280, 800], [648, 422], [1600, 422], [648, 500], [700, 450],
    [1024, 500], [726, 541], [1920, 541], [726, 700], [800, 557]]) {
    assert.ok(!compact(width, height) && !wideHidden(width, height), `${width}x${height}`);
  }
});

test('break apart and number bonds draw the compact tree on upright windows narrower than 462px', () => {
  const compact = (width, height) => declares('.ba-compact', ['display: block'], width, height);
  const wideHidden = (width, height) => declares('.ba-wide', ['display: none'], width, height);
  for (const width of [320, 360, 375, 390, 414, 430, 461]) {
    for (const height of [520, 568, 640, 667, 844, 896, 932, 1000].filter((h) => h > width)) {
      assert.ok(compact(width, height) && wideHidden(width, height), `${width}x${height}`);
    }
  }
  for (const [width, height] of [[462, 1000], [480, 900], [768, 1024], [1280, 800]]) {
    assert.ok(!compact(width, height) && !wideHidden(width, height), `${width}x${height}`);
  }
});

// Measured in headless Chromium with 499 + 499, 999 − 888, 985 − 196, Mine and the lessons: from 462px wide the wide
// tree's text is under 14px up to 588px tall and at 601-838px tall when up to 500px wide, up to 857px tall when 501-600px
// wide, and up to 908px tall when wider. At 589-600px tall up to 500px wide the keys' two rows of six leave it 14px.
test('break apart and number bonds draw the compact tree on upright windows 462px wide or more where the wide tree\'s text measured under 14px', () => {
  const compact = (width, height) => declares('.ba-compact', ['display: block'], width, height);
  const wideHidden = (width, height) => declares('.ba-wide', ['display: none'], width, height);
  for (const [width, height] of [[462, 800], [462, 463], [462, 588], [500, 501], [500, 588], [462, 601], [500, 601],
    [480, 700], [500, 800], [462, 838], [500, 838], [501, 502], [501, 600], [540, 800], [600, 601], [501, 857],
    [600, 857], [601, 602], [601, 800], [768, 900], [601, 908], [907, 908]]) {
    assert.ok(compact(width, height) && wideHidden(width, height), `${width}x${height}`);
  }
  for (const [width, height] of [[462, 589], [500, 589], [462, 600], [500, 600], [462, 839], [500, 839], [480, 900],
    [462, 1000], [501, 858], [600, 858], [540, 900], [601, 909], [768, 909], [907, 909], [768, 1024], [810, 1080],
    [1024, 1366]]) {
    assert.ok(!compact(width, height) && !wideHidden(width, height), `${width}x${height}`);
  }
});

test('break apart\'s compact viewBox is at most 416 units tall', () => {
  // At 360x640 a three-line "Unbundle to take away 196 from 985" prompt leaves the tree 116.5px tall, and 50-unit text
  // reaches 14px there only when the viewBox is 116.5 * 50 / 14 = 416 units tall or less.
  const view = readFileSync(new URL('../src/ui/breakapart-view.js', import.meta.url), 'utf8');
  const H = Number(/const COMPACT = \{[^}]*?\bH: (\d+)/.exec(view)[1]);
  assert.ok(H <= 416, `COMPACT H is ${H}`);
});

test('the compact tree\'s numbers, sums and top line are 50 units, and the wide tree keeps its 34, 32 and 56 unit text', () => {
  const sizes = (selector) => topLevelRules(css).filter((r) => r.selector === selector)
    .map((r) => /font-size:\s*([^;]+?)\s*(?:;|$)/.exec(r.body)?.[1]).filter(Boolean);
  assert.deepEqual(sizes('.ba-compact .ba-bubble text'), ['50px']);
  assert.deepEqual(sizes('.ba-compact .ba-eq'), ['50px']);
  assert.deepEqual(sizes('.ba-compact .ba-whole'), ['50px']);
  assert.deepEqual(sizes('.ba-bubble text'), ['34px']);
  assert.deepEqual(sizes('.ba-tree .ba-eq'), ['32px']);
  assert.deepEqual(sizes('.ba-whole'), ['56px']);
  assert.ok(topLevelRules(css).some((r) => r.selector === '.ba-compact' && /display:\s*none/.test(r.body)));
});

test('a part in units draws its count at the bubble numbers\' size and its word at least as big as the tree\'s sums', () => {
  const sizes = (selector) => topLevelRules(css).filter((r) => r.selector === selector)
    .map((r) => /font-size:\s*([^;]+?)\s*(?:;|$)/.exec(r.body)?.[1]).filter(Boolean);
  const px = (selector) => {
    const [size, ...more] = sizes(selector);
    assert.equal(more.length, 0, `${selector} sets its size once`);
    return Number(/^(\d+)px$/.exec(size)[1]);
  };
  // The count is the bubble's own text; only the word, .ba-unit, has a size of its own.
  const view = readFileSync(new URL('../src/ui/breakapart-view.js', import.meta.url), 'utf8');
  assert.match(view, /<text><tspan x="\$\{lines\[0\]\.x\}" y="\$\{lines\[0\]\.y\}">\$\{n\}<\/tspan>/);
  assert.ok(px('.ba-bubble text') >= 34, 'the wide count');
  assert.ok(px('.ba-bubble .ba-unit') >= 32, 'the wide word');
  assert.ok(px('.ba-compact .ba-bubble text') >= 50, 'the compact count');
  assert.ok(px('.ba-compact .ba-bubble .ba-unit') >= 50, 'the compact word');
});

// Measured in headless Chromium with 499 + 499, 999 − 888, 985 − 196, Mine and the lessons: on an upright window 501-600px
// wide the compact tree's text is under 14px up to 735px tall with four rows of keys. With two rows it is still under 14px
// in a lesson up to 514px tall and once solved up to 578px tall, so those get the narrower phones' lesson and solved rows.
test('break apart and number bonds put the keys in two rows of six on an upright window 501-600px wide up to 735px tall', () => {
  const twoRows = (width, height) => declares(':is(.ba, .nb) .ba-pad', ['grid-template-areas: "prompt display" "keys keys"'], width, height);
  for (const [width, height] of [[501, 501], [501, 502], [540, 600], [600, 600], [580, 601], [540, 700], [501, 735], [600, 735]]) {
    assert.ok(twoRows(width, height), `four rows at ${width}x${height}`);
    assert.equal(lastValue(':is(.ba, .nb) .keypad-keys', 'grid-template-columns', width, height),
      'repeat(6, min(var(--key), calc((100vw - 42px) / 6)))', `keys at ${width}x${height}`);
  }
  for (const [width, height] of [[501, 736], [540, 736], [600, 736], [500, 650], [601, 794], [700, 900], [600, 501], [601, 501]]) {
    assert.ok(!twoRows(width, height), `two rows at ${width}x${height}`);
  }
  const lessonRows = (width, height) => declares('.play:has(.lesson) :is(.ba, .nb)', ['--key: 52px', 'gap: 6px'], width, height);
  for (const [width, height] of [[501, 501], [501, 514], [514, 514]]) assert.ok(lessonRows(width, height), `lesson at ${width}x${height}`);
  for (const [width, height] of [[501, 515], [514, 515], [540, 600], [600, 600], [601, 602], [600, 501]]) {
    assert.ok(!lessonRows(width, height), `lesson rows at ${width}x${height}`);
  }
});

// Measured the same way: on an upright window wider than 600px the compact tree's text is under 14px up to 793px tall
// with four rows of keys, at every width, and 21.24px or more with two, so neither the lesson nor the solved rows reach it.
test('break apart and number bonds put the keys in two rows of six, with the prompt spanning its row, on an upright window wider than 600px up to 793px tall', () => {
  const twoRows = (width, height) => declares(':is(.ba, .nb) .ba-pad', ['grid-template-areas: "prompt display" "keys keys"'], width, height);
  for (const [width, height] of [[601, 601], [601, 650], [650, 700], [700, 700], [768, 775], [601, 793], [793, 793]]) {
    assert.ok(twoRows(width, height), `four rows at ${width}x${height}`);
    assert.equal(lastValue(':is(.ba, .nb) .ba-prompt', 'width', width, height), 'auto', `prompt at ${width}x${height}`);
  }
  for (const [width, height] of [[601, 794], [768, 794], [768, 1024], [600, 794], [656, 655], [800, 601], [844, 390]]) {
    assert.ok(!twoRows(width, height), `two rows at ${width}x${height}`);
  }
});

test('the solved tree gets the empty rows back only on an upright phone up to 500px wide and 501-732px tall, and on an upright window 501-600px wide up to 578px tall', () => {
  // The keypad's own rule hides it everywhere; every other rule naming a hidden keypad is keyed on a solved tree.
  const solved = mediaRules(css).filter(({ selector }) => selectorItems(selector)
    .some((item) => item !== '.keypad[hidden]' && item.includes('.keypad[hidden]')));
  assert.ok(solved.length > 0, 'no rule selects the solved state by .keypad[hidden]');
  for (const { media, selector } of solved) {
    assert.notEqual(media, null, `${selector} applies at every window size`);
    for (const [width, height] of [[320, 501], [390, 501], [500, 600], [320, 600], [390, 601], [500, 689], [426, 715], [320, 732], [500, 732],
      [501, 501], [501, 578], [578, 578]]) {
      assert.ok(matches(media, width, height), `${selector} misses ${width}x${height}`);
    }
    for (const [width, height] of [[501, 579], [578, 579], [579, 578], [501, 600], [501, 700], [600, 600], [390, 733], [500, 733], [390, 500],
      [390, 844], [568, 320], [640, 360]]) {
      assert.ok(!matches(media, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
});

test('a wrapped save warning in the break apart, number bonds and disk table strip is centred and balanced, and the shared .notice rule sets neither', () => {
  const strip = '.tool:has(.ba, .nb, .dk) .banner .notice';
  assert.equal(topLevelValue(strip, 'text-align'), 'center');
  assert.equal(topLevelValue(strip, 'text-wrap'), 'balance');
  for (const { media, selector, body } of mediaRules(css)) {
    if (!selectorItems(selector).includes('.notice')) continue;
    assert.doesNotMatch(body, /(?:^|;)\s*text-(?:align|wrap):/, `${selector} in ${media ?? 'no @media'} aligns every warning`);
  }
});

test('a wrapped save warning on the number line\'s solved banner is centred and balanced', () => {
  const banner = '.tool:has(.nl) .banner .notice';
  assert.equal(topLevelValue(banner, 'text-align'), 'center');
  assert.equal(topLevelValue(banner, 'text-wrap'), 'balance');
});

// Measured with the save warning and no mine line: the row squeezed Next until "Next" ran past its right edge in the disk
// table at 320x568, 360x640, 375x667 and 390x600, and in all three tools at 390x844.
test('Next\'s label is centred in its own box in the break apart, number bonds and disk table strip, so a squeezed Next never cuts it off', () => {
  const centred = ['display: flex', 'align-items: center', 'justify-content: center'];
  for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 600], [390, 844], [414, 896], [500, 800]]) {
    assert.ok(declares('.tool:has(.ba, .nb, .dk) .banner .start', centred, width, height), `${width}x${height}`);
  }
});

test('the number line\'s solved banner keeps its reward line 40px, centred and padded off the window\'s edges on upright phones up to 500px wide', () => {
  const rulesFor = (target) => mediaRules(css).filter(({ selector }) => selectorItems(selector).includes(target));
  const declared = (body, property) => body.split(';').map((d) => d.trim().replace(/\s+/g, ' '))
    .filter((d) => d.startsWith(`${property}:`)).map((d) => d.slice(property.length + 1).trim()).at(-1);
  const earned = rulesFor('.tool:has(.nl) .earned');
  assert.ok(earned.length > 0, 'no rule selects .tool:has(.nl) .earned');
  for (const { media, selector } of earned) {
    assert.notEqual(media, null, `${selector} applies at every window size`);
    for (const [width, height] of [[320, 900], [344, 900]]) assert.ok(matches(media, width, height), `${selector} misses ${width}x${height}`);
    for (const [width, height] of [[501, 900], [844, 390]]) assert.ok(!matches(media, width, height), `${selector} reaches ${width}x${height}`);
  }
  const phone = earned.filter(({ media }) => matches(media, 320, 900)).at(-1).body;
  assert.ok(pxValue(declared(phone, 'font-size')) <= 40, `the reward line is ${declared(phone, 'font-size')} at 320px wide`);
  assert.equal(declared(phone, 'text-align'), 'center');
  const banner = rulesFor('.tool:has(.nl) .banner');
  assert.ok(banner.length > 0, 'no rule selects .tool:has(.nl) .banner');
  for (const { media, selector, body } of banner) {
    assert.notEqual(media, null, `${selector} applies at every window size`);
    for (const [width, height] of [[320, 900], [344, 900]]) assert.ok(matches(media, width, height), `${selector} misses ${width}x${height}`);
    assert.ok(!matches(media, 501, 900), `${selector} reaches 501x900`);
    const padding = declared(body, 'padding')?.split(' ') ?? [];
    const sides = padding.length === 1 ? [padding[0], padding[0]] : [padding[1], padding[3] ?? padding[1]];
    for (const side of sides) assert.ok(pxValue(side) >= 8, `${selector} { padding: ${padding.join(' ')} } leaves under 8px at a side`);
  }
});

// The last value a rule outside every @media block gives this selector for the property.
function topLevelValue(selector, property) {
  const values = mediaRules(css)
    .filter(({ media, selector: s }) => media === null && selectorItems(s).includes(selector))
    .flatMap(({ body }) => body.split(';').map((d) => d.trim().replace(/\s+/g, ' ')))
    .filter((d) => d.startsWith(`${property}:`))
    .map((d) => d.slice(property.length + 1).trim());
  assert.ok(values.length > 0, `no top-level ${selector} rule sets ${property}`);
  return values.at(-1);
}

function px(selector, property, pattern) {
  const value = topLevelValue(selector, property);
  const found = pattern.exec(value);
  assert.ok(found, `${selector} { ${property}: ${value} } is not the px value this test reads`);
  return Number(found[1]);
}

test('the number line\'s hop labels are 32px, the size hopLabels sizes their boxes for', () => {
  for (const selector of ['.nl-hop-label', '.nl-pending-label']) assert.equal(topLevelValue(selector, 'font-size'), '32px', selector);
});

// Checks the sizes against two measured drawing heights, not the live layout: a layout change that shrinks the drawing
// below 62px gets past it.
test('the disk table\'s shown controls and their focus rings fit the drawing an upright phone 501-600px tall leaves with the keypad open', () => {
  const ring = px('.play :is(button, a):focus-visible', 'outline', /^(\d+)px\b/)
    + px('.play .dk-keys button:focus-visible', 'outline-offset', /^(\d+)px$/);
  const key = px('.dk-keys button', 'width', /^(\d+)px$/);
  assert.ok(key >= 44, `.dk-keys button is ${key}px wide`);
  const height = px('.dk-keys button', 'height', /^(\d+)px$/);
  assert.ok(height >= 44, `.dk-keys button is ${height}px tall`);

  // 108px is STACK in src/ui/disks-view.js: below it fit lays the controls side by side instead of stacking them.
  const gap = px('.dk-keys-stack > div', 'gap', /^(\d+)px$/);
  const stackTop = px('.dk-keys-stack > div', 'top', /^calc\(50% - (\d+)px\)$/);
  assert.equal(stackTop, (2 * height + gap) / 2, 'the stack is not centred on the drawing');
  assert.ok(2 * height + gap + 2 * ring <= 108, `the stack and its ring need ${2 * height + gap + 2 * ring}px`);

  // 62px was the shortest drawing measured on an upright phone 320-500px wide and 501-600px tall with the keypad open,
  // at 320x501 in a Mine problem with a three-line message, before #237 moved the written problem beside the table. It
  // stays as a floor for the shorter windows.
  assert.equal(topLevelValue('.dk-keys-short > div', 'flex-direction'), 'row');
  const shortTop = px('.dk-keys-short > div', 'top', /^calc\(50% - (\d+)px\)$/);
  assert.equal(shortTop, height / 2, 'the short row is not centred on the drawing');
  assert.ok(height + 2 * ring <= 62, `the short row and its ring need ${height + 2 * ring}px`);

  for (const [width, h] of [[320, 501], [360, 568], [500, 600], [320, 600], [500, 501]]) {
    assert.ok(declares('.dk-table:has(.dk-keys-stack:focus-within)', ['margin-right: 54px'], width, h),
      `.dk-table:has(.dk-keys-stack:focus-within) keeps no 54px strip at ${width}x${h}`);
  }
});

test('the disk table\'s focused controls stand at the top of its box, taking no strip, only where the open keypad\'s written problem sits beside the table', () => {
  const open = '.dk:has(.keypad:not([hidden]))';
  const rules = [
    [`${open} .dk-table:has(.dk-keys-top:focus-within)`, ['margin-right: 0']],
    [`${open} .dk-keys-top > div`, ['top: var(--dk-top)', 'flex-direction: column']],
    [`${open} .dk-keys-top-row > div`, ['flex-direction: row']],
  ];
  for (const [selector, declarations] of rules) {
    for (const [width, height] of [[320, 707], [341, 739], [361, 767], [406, 839], [451, 923], [340, 601], [320, 501], [500, 501]]) {
      assert.ok(declares(selector, declarations, width, height), `${selector} misses ${width}x${height}`);
    }
    for (const [width, height] of [[320, 708], [341, 740], [361, 768], [406, 840], [451, 924], [501, 700], [320, 500], [568, 320],
      [640, 360]]) {
      assert.ok(!declares(selector, declarations, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
});

test('the disk table\'s focused stack stands at the top of its box over the written problem, taking no strip, only on a sideways window 600px wide or less with the keypad open', () => {
  const open = '.dk:has(.keypad:not([hidden]))';
  const rules = [
    [`${open} .dk-keys-over > div`, ['top: var(--dk-top)', 'flex-direction: column']],
    [`${open} .dk-table:has(.dk-keys-over:focus-within)`, ['margin-right: 0']],
  ];
  for (const [selector, declarations] of rules) {
    for (const [width, height] of [[480, 320], [500, 320], [520, 320], [568, 320], [600, 400]]) {
      assert.ok(declares(selector, declarations, width, height), `${selector} misses ${width}x${height}`);
    }
    for (const [width, height] of [[640, 360], [320, 568], [390, 640], [500, 600], [320, 501]]) {
      assert.ok(!declares(selector, declarations, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
  const over = mediaRules(css).filter(({ selector }) => selector.includes('dk-keys-over'));
  assert.deepEqual(over.map(({ media }) => media), Array(2).fill('(orientation: landscape) and (max-width: 600px)'));
  assert.equal(topLevelValue('.dk-keys-stack > div', 'left'), 'calc(100% + 10px)');
});

test('the disk table\'s pop and fade play only when the device allows motion, and a taken disk\'s copy is not drawn otherwise', () => {
  const motion = '(prefers-reduced-motion: no-preference)';
  const declarations = (body) => body.split(';').map((d) => d.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const rulesFor = (item) => mediaRules(css).filter(({ selector }) => selectorItems(selector).includes(item));
  for (const item of ['.dk-new', '.dk-fade']) {
    for (const { media, selector, body } of rulesFor(item).filter(({ media }) => media !== motion)) {
      assert.ok(!declarations(body).some((d) => /^animation(?:-name)?:/.test(d)),
        `${selector} in ${media ?? 'no @media'} animates ${item} without asking the device`);
    }
  }
  const moving = (item) => rulesFor(item).filter(({ media }) => media === motion).flatMap(({ body }) => declarations(body));
  assert.ok(moving('.dk-new').some((d) => /^animation: dk-pop\b/.test(d)), `no ${motion} rule pops .dk-new`);
  const fade = moving('.dk-fade');
  assert.ok(fade.some((d) => /^animation: dk-fade\b.*\bforwards\b/.test(d)), `no ${motion} rule fades .dk-fade and holds its end`);
  assert.ok(fade.some((d) => d.startsWith('display:') && d !== 'display: none'), `no ${motion} rule draws .dk-fade`);
  assert.equal(topLevelValue('.dk-fade', 'display'), 'none');
  assert.equal(topLevelValue('.dk-fade', 'pointer-events'), 'none');

  const top = topLevelRules(css);
  const block = top.find(({ selector }) => selector === `@media ${motion}`);
  assert.ok(block, `no @media ${motion} block`);
  for (const name of ['dk-pop', 'dk-fade']) {
    assert.ok(!top.some(({ selector }) => selector === `@keyframes ${name}`), `@keyframes ${name} is outside every @media`);
    assert.ok(topLevelRules(block.body).some(({ selector }) => selector === `@keyframes ${name}`), `@keyframes ${name} is not in @media ${motion}`);
  }
});

test('a solve\'s celebration and its confetti move only when the device allows motion, end on the still picture within 2s and take no taps', () => {
  const motion = '(prefers-reduced-motion: no-preference)';
  const declarations = (body) => body.split(';').map((d) => d.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const celebrating = mediaRules(css).filter(({ selector }) => selectorItems(selector).some((item) => /\.celebrat(?:ion|e-)|\.confetti/.test(item)));
  for (const { media, selector, body } of celebrating.filter(({ media }) => media !== motion)) {
    assert.ok(!declarations(body).some((d) => /^animation(?:-name)?:/.test(d)), `${selector} in ${media ?? 'no @media'} animates without asking the device`);
  }
  for (const name of MOVES) {
    const moving = celebrating.filter(({ media, selector }) => media === motion && selectorItems(selector).includes(`.celebrate-${name}`));
    assert.ok(moving.flatMap(({ body }) => declarations(body)).some((d) => new RegExp(`^animation: celebrate-${name}\\b`).test(d)),
      `no ${motion} rule moves .celebrate-${name} with celebrate-${name}`);
  }
  const bursting = celebrating.filter(({ media, selector }) => media === motion && selectorItems(selector).includes('.confetti-piece'));
  assert.ok(bursting.flatMap(({ body }) => declarations(body)).some((d) => /^animation: celebrate-confetti\b/.test(d)), `no ${motion} rule bursts the confetti`);
  // Confetti rests faded out, and without motion it is not drawn at all.
  assert.equal(topLevelValue('.confetti', 'display'), 'none');
  assert.equal(topLevelValue('.confetti-piece', 'opacity'), '0');
  // Wherever a figure's 50px slot can't fit, the confetti hides with it.
  const hiding = topLevelRules(css.replace(/\/\*[\s\S]*?\*\//g, '')).filter(({ selector }) => selector.startsWith('@container'));
  assert.ok(hiding.some(({ selector, body }) => /^@container celebrate \(width < 50px\) or \(height < 50px\)$/.test(selector) && /\.celebrate > svg \{ display: none; \}/.test(body)),
    'no rule hides the figures below a 50px slot');
  assert.ok(hiding.some(({ selector, body }) => /^@container celebration \(height < 50px\)$/.test(selector) && /\.celebration \.confetti \{ display: none; \}/.test(body)),
    'no rule hides the confetti where the figures hide');

  const seconds = (time) => (time.endsWith('ms') ? Number(time.slice(0, -2)) / 1000 : Number(time.slice(0, -1)));
  for (const { selector, body } of celebrating.filter(({ media }) => media === motion)) {
    for (const d of declarations(body).filter((d) => d.startsWith('animation'))) {
      assert.match(d, /^animation: /, `${selector} sets ${d}: give the whole move in one animation shorthand`);
      assert.doesNotMatch(d, /\binfinite\b/, `${selector} never stops moving`);
      const [duration, delay = '0s'] = d.match(/\b\d*\.?\d+m?s\b/g);
      const count = Number(/ (\d*\.?\d+)(?: |$)/.exec(d.slice('animation:'.length))?.[1] ?? 1);
      assert.ok(seconds(delay) + seconds(duration) * count <= 2, `${selector} is still moving after 2s: ${d}`);
    }
  }

  const top = topLevelRules(css);
  const block = top.find(({ selector }) => selector === `@media ${motion}`);
  assert.ok(!top.some(({ selector }) => selector.startsWith('@keyframes celebrate-')), '@keyframes celebrate-* outside every @media');
  const frames = topLevelRules(block.body).filter(({ selector }) => selector.startsWith('@keyframes celebrate-'));
  assert.deepEqual(frames.map(({ selector }) => selector).sort(), [...MOVES, 'confetti'].map((name) => `@keyframes celebrate-${name}`).sort());
  for (const { selector, body } of frames) {
    const stops = topLevelRules(body).flatMap((frame) => frame.selector.split(',').map((stop) => stop.trim()));
    assert.ok(!stops.some((stop) => stop === 'to' || stop === '100%'), `${selector} has a last frame, so it does not end on the still picture`);
  }

  assert.equal(topLevelValue('.celebration', 'pointer-events'), 'none');
  assert.equal(topLevelValue('.celebration', 'overflow'), 'hidden');
});

test('Count it keeps its label on one line with the keypad open on an upright phone 320-360px wide and 450px tall or more', () => {
  const narrow = [
    ['.dk:has(.keypad:not([hidden]))', ['column-gap: 6px']],
    ['.dk:has(.keypad:not([hidden])) .dk-actions button', ['padding: 0 8px']],
  ];
  for (const [selector, declarations] of narrow) {
    for (const [width, height] of [[320, 450], [320, 500], [320, 501], [320, 568], [340, 600], [360, 640], [320, 740], [360, 844]]) {
      assert.ok(declares(selector, declarations, width, height), `${selector} misses ${width}x${height}`);
    }
    for (const [width, height] of [[361, 640], [390, 844], [320, 449], [300, 568], [568, 320], [640, 360]]) {
      assert.ok(!declares(selector, declarations, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
});

const OUTSIDE_LESSON_BAR = '.bar:not(:has(.how))';
const KEYPAD_BAR = `.play:has(.dk .keypad:not([hidden])) > ${OUTSIDE_LESSON_BAR}`;
const KEYPAD_BARS = [KEYPAD_BAR, OUTSIDE_LESSON_BAR];
const LESSON_BAR = '.bar:has(.how)';

// The value a bar gets for the property from the rules written for such bars, given in the order their specificity
// ranks them: by default every bar outside a lesson's, and with KEYPAD_BARS the disk table keypad bar's own first, while
// its keypad shows. Null when none sets it.
function barValue(part, property, width, height, bars = [OUTSIDE_LESSON_BAR]) {
  for (const bar of bars) {
    const value = lastValue(`${bar}${part}`, property, width, height);
    if (value !== null) return value;
  }
  return null;
}

// A font size of Apx, or min(Apx, calc((100vw - Bpx) / C)), worked out at a window width.
function fontAt(value, width) {
  const plain = /^(\d+(?:\.\d+)?)px$/.exec(value ?? '');
  if (plain) return Number(plain[1]);
  const form = /^min\((\d+(?:\.\d+)?)px, calc\(\(100vw - (\d+(?:\.\d+)?)px\) \/ (\d+(?:\.\d+)?)\)\)$/.exec(value ?? '');
  assert.ok(form, `the problem's font-size should be Apx or min(Apx, calc((100vw - Bpx) / C)), got ${value}`);
  return Math.min(Number(form[1]), (width - Number(form[2])) / Number(form[3]));
}

// The gap, side padding, Home's side padding and the problem's font, in px, that such bars get, falling back to the
// bar's, every button's and the problem's own rules where no rule for such bars sets them.
function barSpacing(width, height, bars = [OUTSIDE_LESSON_BAR]) {
  const own = (part, property) => barValue(part, property, width, height, bars);
  const side = (value) => Number(/^(?:\S+ )?(\d+(?:\.\d+)?)px\b/.exec(value)?.[1]);
  const padding = lastValue('.bar', 'padding', width, height);
  return {
    gap: side(own('', 'gap') ?? lastValue('.bar', 'gap', width, height)),
    left: side(own('', 'padding-left') ?? padding),
    right: side(own('', 'padding-right') ?? padding),
    home: side(own(' .home-button', 'padding') ?? lastValue('button', 'padding', width, height)),
    font: fontAt(own(' .problem', 'font-size') ?? lastValue('.problem', 'font-size', width, height), width),
  };
}

test('outside a lesson the bar keeps the problem on one line beside the disk table\'s open keypad on an upright phone 320-500px wide and 501-600px tall', () => {
  const parts = [['', 'gap'], ['', 'padding-left'], ['', 'padding-right'], [' .home-button', 'padding'],
    [' .problem', 'white-space'], [' .problem', 'font-size'], [' .stats span', 'white-space']];
  for (const [width, height] of [[320, 501], [340, 568], [360, 600], [330, 530], [361, 568], [390, 501], [500, 600]]) {
    const at = `at ${width}x${height}`;
    const bar = barSpacing(width, height, KEYPAD_BARS);
    assert.deepEqual([bar.gap, bar.left, bar.right, bar.home], [8, 8, 8, 4], `the keypad bar's spacing ${at}`);
    assert.equal(barValue(' .problem', 'white-space', width, height, KEYPAD_BARS), 'nowrap', `the problem ${at}`);
    assert.equal(barValue(' .stats span', 'white-space', width, height, KEYPAD_BARS), 'nowrap', `the stats parts ${at}`);
    // The font this bar had before every bar outside a lesson shrank its problem, within half a pixel.
    const before = Math.min(30, (width - 204) / 5.2);
    assert.ok(Math.abs(bar.font - before) <= 0.5, `the problem is ${bar.font}px ${at}, ${before}px before`);
    for (const [part, property] of parts) {
      const keypadOwn = lastValue(`${KEYPAD_BAR}${part}`, property, width, height);
      assert.ok(keypadOwn === null || keypadOwn !== lastValue(`.bar:not(:has(.how))${part}`, property, width, height),
        `${KEYPAD_BAR}${part} gives ${property}: ${keypadOwn} again ${at}`);
    }
  }
  for (const [width, height] of [[501, 568], [320, 500], [320, 601], [319, 568], [390, 844], [568, 320]]) {
    const at = `at ${width}x${height}`;
    for (const [part, property] of parts) {
      assert.equal(lastValue(`${KEYPAD_BAR}${part}`, property, width, height), null, `${KEYPAD_BAR}${part} ${at}`);
    }
    if (width < 320 || width > 500 || height < 501) {
      assert.equal(barValue(' .problem', 'white-space', width, height, KEYPAD_BARS), null, `the problem keeps one line ${at}`);
    }
  }
  // It must stay readable at 320px and be full size, within the half pixel above, by 360px.
  const [narrowest, full] = [barSpacing(320, 568, KEYPAD_BARS).font, barSpacing(360, 568, KEYPAD_BARS).font];
  assert.ok(narrowest >= 22, `the problem is ${narrowest}px at 320px wide`);
  assert.ok(full >= 29.5, `the problem is ${full}px at 360px wide`);
});

// Measured in headless Chromium in SF Pro Rounded, the page's first font: the word "Home" at Home's 20px bold, and the
// widest part of the stats, "Methane 99999", at the stats' 16px. The widest problem, "888 − 888", measured 5.14em and
// is taken as 5.2em, as the disk table keypad bar's rule took it.
const HOME_WORD = 54.42;
const WIDEST_STATS = 110.77;
const WIDEST_PROBLEM_EM = 5.2;

test('outside a lesson the bar keeps the problem on one line and fits the widest problem and stats on an upright phone 320-500px wide and 501px tall or more', () => {
  const oneLine = [
    [' .problem', 'white-space', 'nowrap'], [' .stats', 'min-width', '0'], [' .stats span', 'white-space', 'nowrap'],
  ];
  for (const [width, height] of [[320, 501], [344, 900], [390, 844], [404, 900], [405, 900], [430, 932], [500, 1000]]) {
    for (const [part, property, value] of oneLine) {
      assert.equal(barValue(part, property, width, height), value, `${part} ${property} at ${width}x${height}`);
    }
    // Two lines of stats stay within Home's 44px, so they never make the bar taller.
    const statsLines = 2 * Number(barValue(' .stats', 'line-height', width, height))
      * Number(/^(\d+)px$/.exec(lastValue('.stats', 'font-size', width, height))?.[1]);
    assert.ok(statsLines <= 44, `two lines of stats take ${statsLines}px at ${width}x${height}`);
  }
  for (const [width, height] of [[501, 900], [320, 500], [390, 450], [568, 320]]) {
    for (const [part, property] of oneLine) {
      assert.equal(barValue(part, property, width, height), null, `${part} ${property} reaches ${width}x${height}`);
    }
  }
  const usual = (bar) => bar.gap === 12 && bar.left === 12 && bar.right === 12 && bar.home === 18;
  const needs = (bar, font) => bar.left + bar.right + 2 * bar.gap + HOME_WORD + 2 * bar.home + WIDEST_STATS
    + WIDEST_PROBLEM_EM * font;
  for (let width = 320; width <= 500; width++) {
    const bar = barSpacing(width, 900);
    assert.ok(needs(bar, bar.font) <= width, `the bar needs ${needs(bar, bar.font)}px at ${width}px wide`);
    if (usual(bar)) assert.equal(bar.font, 30, `the problem is ${bar.font}px with the usual spacing at ${width}px`);
    // The narrow spacing only where the usual spacing and a 30px problem would not fit.
    else assert.ok(needs({ gap: 12, left: 12, right: 12, home: 18 }, 30) > width, `the bar narrows at ${width}px wide`);
  }
  assert.ok(barSpacing(320, 900).font >= 22, `the problem is ${barSpacing(320, 900).font}px at 320px wide`);
});

// Measured as HOME_WORD was, in headless Chromium in SF Pro Rounded: the widest of the ten Mine labels with its dot,
// "Module 4, Topic C ·", at the label's 14px beside 16px stats. It is wider than every ore part, so it is the widest
// part of a Mine problem's stats.
const WIDEST_MINE_STATS = 111.48;
const MINE_BAR = '.bar:has(.mine-label)';

// The label's size beside stats this size, from its max(Apx, Bem).
function mineLabelPx(statsPx) {
  const form = /^max\((\d+)px, (\d+(?:\.\d+)?)em\)$/.exec(topLevelValue('.mine-label', 'font-size'));
  assert.ok(form, `the Mine label's font-size should be max(Apx, Bem), got ${topLevelValue('.mine-label', 'font-size')}`);
  return Math.max(Number(form[1]), Number(form[2]) * statsPx);
}

test('a Mine problem\'s bar keeps the problem on one line and fits the widest problem and its widest stats on an upright phone 320-500px wide and 450px tall or more', () => {
  const bars = [MINE_BAR, OUTSIDE_LESSON_BAR];
  const oneLine = [[' .home-button', 'flex-shrink', '0'], [' .problem', 'white-space', 'nowrap'],
    [' .stats', 'min-width', '0'], [' .stats span', 'white-space', 'nowrap']];
  for (const [width, height] of [[320, 450], [320, 501], [344, 900], [390, 500], [404, 900], [405, 900], [430, 932], [500, 1000]]) {
    const at = `at ${width}x${height}`;
    for (const [part, property, value] of oneLine) assert.equal(barValue(part, property, width, height, bars), value, `${part} ${property} ${at}`);
    const statsPx = Number(/^(\d+)px$/.exec(lastValue('.stats', 'font-size', width, height))[1]);
    assert.equal(mineLabelPx(statsPx), 14, `the label ${at}`);
    // Two lines of stats stay within Home's 44px, so they never make the bar taller.
    const statsLines = 2 * Number(barValue(' .stats', 'line-height', width, height, bars)) * statsPx;
    assert.ok(statsLines <= 44, `two lines of stats take ${statsLines}px ${at}`);
  }
  for (const [width, height] of [[320, 449], [480, 450], [568, 320], [740, 360]]) {
    for (const [part, property] of oneLine) {
      assert.equal(lastValue(`${MINE_BAR}${part}`, property, width, height), null, `${part} ${property} reaches ${width}x${height}`);
    }
  }
  assert.ok(WIDEST_MINE_STATS > WIDEST_STATS, 'the label is the widest part of a Mine problem\'s stats');
  const usual = (bar) => bar.gap === 12 && bar.left === 12 && bar.right === 12 && bar.home === 18;
  const needs = (bar, font) => bar.left + bar.right + 2 * bar.gap + HOME_WORD + 2 * bar.home + WIDEST_MINE_STATS
    + WIDEST_PROBLEM_EM * font;
  // Up to the widest upright window of each height.
  for (const height of [450, 900]) {
    for (let width = 320; width <= Math.min(500, height - 1); width++) {
      const at = `at ${width}x${height}`;
      const bar = barSpacing(width, height, bars);
      assert.ok(needs(bar, bar.font) <= width, `the bar needs ${needs(bar, bar.font)}px ${at}`);
      if (usual(bar)) assert.equal(bar.font, 30, `the problem is ${bar.font}px with the usual spacing ${at}`);
      // The narrow spacing only where the usual spacing and a 30px problem would not fit.
      else assert.ok(needs({ gap: 12, left: 12, right: 12, home: 18 }, 30) > width, `the bar narrows ${at}`);
    }
    assert.ok(barSpacing(320, height, bars).font >= 22, `the problem is ${barSpacing(320, height, bars).font}px at 320x${height}`);
  }
  // Beside the disk table's open keypad the bar keeps its own narrow spacing up to 500px wide.
  for (const width of [320, 340, 360, 405, 406, 450, 500]) {
    const bar = barSpacing(width, 600, [KEYPAD_BAR, ...bars]);
    assert.ok(needs(bar, bar.font) <= width, `beside the keypad the bar needs ${needs(bar, bar.font)}px at ${width}x600`);
  }
});

test('a Mine problem\'s bar keeps the problem on one line from 501px wide and tall, and on its side moves its stats under the problem, beside Home, up to 567px wide, gives up 2px on the right from 568px to 739px and breaks them from 740px', () => {
  const blocks = [
    [[[`${MINE_BAR} .home-button`, ['flex-shrink: 0']], [`${MINE_BAR} .problem`, ['white-space: nowrap']],
      [`${MINE_BAR} .stats`, ['min-width: 0', 'line-height: 1.1']], [`${MINE_BAR} .stats span`, ['white-space: nowrap']]],
    [[501, 900], [520, 900], [768, 1024], [1024, 768], [1180, 820]], [[320, 449], [568, 320], [740, 360], [501, 500]]],
    [[['.play:has(.mine-label)', ['grid-template-columns: min-content minmax(0, 1fr)']],
      ['.play:has(.mine-label) > .bar', ['display: grid', 'grid-template-columns: auto auto', 'padding-left: 6px', 'padding-right: 6px']],
      // A grid item doesn't keep its width as a flex item with flex-shrink: 0 does, so Home keeps its word's this way.
      ['.play:has(.mine-label) .home-button', ['grid-row: 1 / 3', 'padding: 0 4px', 'min-width: max-content']],
      ['.play:has(.mine-label) .stats', ['font-size: 16px', 'white-space: nowrap']],
      ['.play:has(.mine-label) > .lesson :is(button, .how)', ['padding: 2px 12px']]],
    [[480, 320], [533, 320], [480, 450], [520, 450], [567, 500]], [[568, 320], [739, 360], [390, 844], [320, 450], [1024, 768]]],
    [[['.play:has(.lesson .how) > .bar:has(.mine-label)', ['padding-right: 4px']]],
      [[568, 320], [640, 360], [667, 375], [739, 360]], [[567, 320], [740, 360], [390, 844], [1024, 768]]],
    [[['.play:has(.mine-label)', ['grid-template-columns: min-content minmax(0, 1fr)']],
      ['.play:has(.mine-label) :is(.problem, .stats span)', ['white-space: nowrap']],
      ['.play:has(.mine-label) .stats', ['line-height: 1.1']], ['.play:has(.mine-label) .home-button', ['flex-shrink: 0']]],
    [[740, 360], [844, 390], [932, 430], [1000, 500]], [[739, 360], [1024, 768], [568, 320], [390, 844]]],
  ];
  for (const [rules, reached, missed] of blocks) {
    for (const [selector, declarations] of rules) {
      for (const [width, height] of reached) assert.ok(declares(selector, declarations, width, height), `${selector} misses ${width}x${height}`);
      for (const [width, height] of missed) assert.ok(!declares(selector, declarations, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
  // Beside 20px stats the label is 16px, 127.4px at its widest, so two lines of stats at 1.1 fill Home's 44px.
  assert.equal(mineLabelPx(20), 16);
});

// A lesson's bar shows the ore part alone and no label, so no rule written for a Mine problem's bar reaches it.
test('every rule for a Mine problem\'s bar names its label, so lesson bars keep their layout', () => {
  const mine = mediaRules(css).filter(({ selector }) => selector.includes('.mine-label'));
  assert.ok(mine.length > 0);
  for (const { selector } of mine) {
    for (const item of selectorItems(selector)) assert.ok(item.includes('.mine-label'), `${item} could reach a bar without the label`);
  }
});

test('a disk table problem narrows the bar beside the Practice row only on sideways windows up to 567px wide and 500px tall', () => {
  const rules = [
    ['.play:has(.dk)', ['grid-template-columns: min-content minmax(0, 1fr)']],
    ['.play:has(.dk) :is(.problem, .stats span)', ['white-space: nowrap']],
    ['.play:has(.dk) .stats', ['line-height: 1.1']],
    ['.play:has(.dk) .home-button', ['flex-shrink: 0']],
  ];
  for (const [selector, declarations] of rules) {
    for (const [width, height] of [[480, 450], [500, 450], [500, 480], [520, 450]]) {
      assert.ok(declares(selector, declarations, width, height), `${selector} misses ${width}x${height}`);
    }
    for (const [width, height] of [[568, 320], [640, 360], [667, 375], [390, 640], [500, 600], [1024, 768]]) {
      assert.ok(!declares(selector, declarations, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
});

const OUTSIDE_LESSON = '.play:has(.lesson .how)';

test('outside a lesson the bar narrows beside Show me how and the link, with 16px stats, only on sideways windows 568-739px wide and up to 500px tall', () => {
  const rules = [
    [OUTSIDE_LESSON, ['grid-template-columns: min-content minmax(0, 1fr)']],
    [`${OUTSIDE_LESSON} :is(.problem, .stats span)`, ['white-space: nowrap']],
    [`${OUTSIDE_LESSON} .stats`, ['font-size: 16px', 'line-height: 1.1']],
    [`${OUTSIDE_LESSON} > .bar`, ['gap: 6px', 'padding-left: 6px', 'padding-right: 6px']],
    [`${OUTSIDE_LESSON} > .lesson`, ['gap: 6px', 'padding-right: 6px']],
    [`${OUTSIDE_LESSON} .home-button`, ['flex-shrink: 0', 'padding: 0 4px']],
    [`#app ${OUTSIDE_LESSON} > .bar > p.problem[tabindex="-1"]:focus-visible > .focus-text`, ['outline-offset: 1px']],
  ];
  for (const [selector, declarations] of rules) {
    for (const [width, height] of [[568, 320], [568, 360], [600, 360], [640, 360], [667, 375], [700, 400], [739, 360], [739, 500]]) {
      assert.ok(declares(selector, declarations, width, height), `${selector} misses ${width}x${height}`);
    }
    for (const [width, height] of [[567, 320], [740, 360], [844, 390], [568, 501], [390, 844], [320, 568], [500, 450], [1024, 768]]) {
      assert.ok(!declares(selector, declarations, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
  for (const [width, height] of [[568, 320], [739, 360]]) {
    assert.equal(lastValue(`${OUTSIDE_LESSON} .stats`, 'font-size', width, height), '16px', `${width}x${height}`);
    assert.equal(lastValue('.stats', 'font-size', width, height), '20px', `${width}x${height}`);
  }
  // A lesson's bar has no .how in its row, so none of these rules can reach it. A Mine problem's bar has a rule of its
  // own in the same window, tested with the Mine bar's other rules.
  const block = mediaRules(css)
    .filter(({ media }) => media === '(orientation: landscape) and (max-height: 500px) and (min-width: 568px) and (max-width: 739px)')
    .filter(({ selector }) => !selector.includes('.mine-label'));
  assert.equal(block.length, rules.length);
  for (const { selector } of block) {
    for (const item of selectorItems(selector)) {
      assert.ok(item.replace(/^#app /, '').startsWith(OUTSIDE_LESSON), `${item} could reach a lesson's bar`);
    }
  }
});

// The lesson row sits under the bar here, so the speaker takes none of the bar's width. Square windows are left out:
// matches counts them as sideways, where CSS counts them as upright.
// Every rule that could keep a lesson's stats part on one line: in a lesson the stats hold only the ore and its amount,
// so letting them wrap breaks them only between the two.
const LESSON_STATS_PART = [
  '.play:has(.lesson .lesson-line) :is(.problem, .stats span)', '.play:has(.lesson .lesson-line) .stats span',
  `${LESSON_BAR} .stats span`, '.stats span', '.stats',
];

test('a lesson\'s bar on its side keeps the problem on one line and breaks the stats between the ore and its amount, in two lines within Home\'s 44px', () => {
  for (const [width, height] of [[568, 320], [600, 320], [640, 360], [667, 375], [700, 400], [740, 360], [812, 375], [844, 390], [932, 430]]) {
    const at = `at ${width}x${height}`;
    assert.equal(lastValue('.play:has(.lesson .lesson-line) .problem', 'white-space', width, height), 'nowrap', `the problem ${at}`);
    for (const selector of LESSON_STATS_PART) {
      assert.notEqual(lastValue(selector, 'white-space', width, height), 'nowrap', `${selector} ${at}`);
    }
    const statsLines = 2 * Number(lastValue('.play:has(.lesson .lesson-line) .stats', 'line-height', width, height))
      * Number(/^(\d+)px$/.exec(lastValue('.stats', 'font-size', width, height))?.[1]);
    assert.ok(statsLines <= 44, `two lines of stats take ${statsLines}px ${at}`);
  }
});

test('a lesson\'s bar keeps the one-line problem and tight stats, broken between the ore and its amount, with or without a speaker on an upright phone 450-500px tall', () => {
  for (const [width, height] of [[320, 450], [320, 480], [320, 500], [375, 500], [390, 500], [449, 450]]) {
    const at = `at ${width}x${height}`;
    assert.equal(lastValue('.play:has(.lesson .lesson-line) .problem', 'white-space', width, height), 'nowrap',
      `the problem ${at}`);
    for (const selector of LESSON_STATS_PART) {
      assert.notEqual(lastValue(selector, 'white-space', width, height), 'nowrap', `${selector} ${at}`);
    }
    assert.equal(lastValue('.play:has(.lesson .lesson-line) .stats', 'line-height', width, height), '1.1', `the stats ${at}`);
    for (const { media, selector } of mediaRules(css)) {
      if (media !== null && !matches(media, width, height)) continue;
      for (const item of selectorItems(selector)) {
        assert.ok(!(item.includes('.speaker') && (item.includes('.problem') || item.includes('.stats'))),
          `${item} makes the bar depend on the speaker ${at}`);
      }
    }
  }
});

// Measured as HOME_WORD was: the widest of the lesson problems, "440 + 240", at the problem's 30px, 5.04em, taken as
// 5.1em, and the widest part of a lesson's stats broken between the ore and its amount, "Methane", at 16px.
const WIDEST_LESSON_PROBLEM_EM = 5.1;
const WIDEST_LESSON_STATS = 59.6;
// The "?" link beside a lesson's stats from 501px tall.
const LESSON_LINK = 44;
// Home's 4px ring, at no offset on a window this short, and the problem's 4px ring 3px out from its words.
const BAR_RING_ROOM = 11;

test('a lesson\'s bar keeps Home\'s word inside its pill and fits the widest lesson problem and stats on an upright phone 320px wide or more and 450-500px tall', () => {
  const usual = { gap: 12, left: 12, right: 12, home: 18 };
  const isUsual = (bar) => bar.gap === 12 && bar.left === 12 && bar.right === 12 && bar.home === 18;
  // Two rings closer than BAR_RING_ROOM would overlap, so a narrower gap leaves the rest on each side of the problem.
  // The stats take the width left over, so only the problem's own padding keeps that room beside its words.
  const needs = (bar, font) => bar.left + bar.right + 2 * bar.gap + HOME_WORD + 2 * bar.home + WIDEST_LESSON_STATS
    + WIDEST_LESSON_PROBLEM_EM * font + 2 * Math.max(0, BAR_RING_ROOM - bar.gap);
  const problemPadding = (width, height) =>
    Number(/(\d+)px$/.exec(lastValue(`${LESSON_BAR} .problem`, 'padding', width, height) ?? '0px')[1]);
  // Up to the widest upright window of each height, leaving out the square one as the test above does.
  for (const height of [450, 480, 500]) {
    for (let width = 320; width < height; width++) {
      const at = `at ${width}x${height}`;
      const bar = barSpacing(width, height, [LESSON_BAR]);
      assert.equal(lastValue(`${LESSON_BAR} .home-button`, 'flex-shrink', width, height), '0', `Home shrinks ${at}`);
      assert.ok(bar.home >= 4, `Home has ${bar.home}px either side of its word ${at}`);
      assert.ok(needs(bar, bar.font) <= width, `the bar needs ${needs(bar, bar.font)}px ${at}`);
      const ringRoom = bar.gap + problemPadding(width, height);
      assert.ok(ringRoom >= BAR_RING_ROOM, `the problem's words are ${ringRoom}px from Home and the stats ${at}`);
      if (isUsual(bar)) assert.equal(bar.font, 30, `the problem is ${bar.font}px with the usual spacing ${at}`);
      // The narrow spacing only where the usual spacing and a 30px problem would not fit.
      else assert.ok(needs(usual, 30) > width, `the bar narrows ${at}`);
    }
  }
  assert.ok(barSpacing(320, 450, [LESSON_BAR]).font >= 22, `the problem is ${barSpacing(320, 450, [LESSON_BAR]).font}px at 320px`);
  // The blocks that give a lesson's bar its own values here hold nothing else, and reach no other window.
  const blocks = new Set(mediaRules(css)
    .filter(({ media, selector }) => media !== null && matches(media, 320, 480)
      && selectorItems(selector).some((item) => item.startsWith(LESSON_BAR)))
    .map(({ media }) => media));
  assert.ok(blocks.size > 0, 'no rule gives a lesson\'s bar its own values at 320x480');
  for (const { media, selector } of mediaRules(css).filter(({ media }) => blocks.has(media))) {
    for (const item of selectorItems(selector)) assert.ok(item.startsWith(LESSON_BAR), `${item} is not a lesson's bar`);
    for (const [width, height] of [[319, 480], [320, 449], [320, 501], [390, 844], [568, 320], [480, 450]]) {
      assert.ok(!matches(media, width, height), `${selector} reaches ${width}x${height}`);
    }
  }
});

test('a lesson\'s bar breaks its stats between the ore and its amount and fits the widest lesson problem beside the link on an upright phone 320-500px wide and 501px tall or more', () => {
  const usual = { gap: 12, left: 12, right: 12, home: 18 };
  const isUsual = (bar) => bar.gap === 12 && bar.left === 12 && bar.right === 12 && bar.home === 18;
  const needs = (bar, font) => bar.left + bar.right + 3 * bar.gap + HOME_WORD + 2 * bar.home + WIDEST_LESSON_STATS + LESSON_LINK
    + WIDEST_LESSON_PROBLEM_EM * font + 2 * Math.max(0, BAR_RING_ROOM - bar.gap);
  const problemPadding = (width, height) =>
    Number(/(\d+)px$/.exec(lastValue(`${LESSON_BAR} .problem`, 'padding', width, height) ?? '0px')[1]);
  for (const height of [501, 568, 640, 844, 1000]) {
    for (let width = 320; width <= 500; width++) {
      const at = `at ${width}x${height}`;
      assert.equal(barValue(' .stats span', 'white-space', width, height, [LESSON_BAR]), 'normal', `the stats part ${at}`);
      assert.equal(barValue(' .problem', 'white-space', width, height, [LESSON_BAR]), 'nowrap', `the problem ${at}`);
      // Two lines of stats stay within Home's 44px, so they never make the bar taller.
      const statsLines = 2 * Number(barValue(' .stats', 'line-height', width, height, [LESSON_BAR]))
        * Number(/^(\d+)px$/.exec(lastValue('.stats', 'font-size', width, height))?.[1]);
      assert.ok(statsLines <= 44, `two lines of stats take ${statsLines}px ${at}`);
      const bar = barSpacing(width, height, [LESSON_BAR]);
      assert.ok(bar.home >= 4, `Home has ${bar.home}px either side of its word ${at}`);
      assert.ok(needs(bar, bar.font) <= width, `the bar needs ${needs(bar, bar.font)}px ${at}`);
      assert.ok(bar.gap + problemPadding(width, height) >= BAR_RING_ROOM, `the problem's words are too close to Home ${at}`);
      if (isUsual(bar)) assert.equal(bar.font, 30, `the problem is ${bar.font}px with the usual spacing ${at}`);
      // The narrow spacing only where the usual spacing and a 30px problem would not fit.
      else assert.ok(needs(usual, 30) > width, `the bar narrows ${at}`);
    }
  }
  assert.ok(barSpacing(320, 568, [LESSON_BAR]).font >= 21, `the problem is ${barSpacing(320, 568, [LESSON_BAR]).font}px at 320px`);
  assert.equal(barSpacing(366, 568, [LESSON_BAR]).font, 30);
  for (const [width, height] of [[501, 900], [320, 500], [568, 320], [1024, 768]]) {
    assert.equal(lastValue(`${LESSON_BAR} .stats span`, 'white-space', width, height) === 'normal', false,
      `the stats break reaches ${width}x${height}`);
  }
});

// The value the last rule that applies in a window this size and lists this selector gives the property, else null.
function lastValue(selector, property, width, height) {
  let value = null;
  for (const { media, selector: s, body } of mediaRules(css)) {
    if ((media !== null && !matches(media, width, height)) || !selectorItems(s).includes(selector)) continue;
    for (const given of body.split(';').map((d) => d.trim().replace(/\s+/g, ' '))) {
      if (given.startsWith(`${property}:`)) value = given.slice(property.length + 1).trim();
    }
  }
  return value;
}

test('the Hop button shares the prompt\'s row on an upright phone 450-567px tall, so the line never gets shorter as the window grows past 500px', () => {
  const rows = '"line line line" "msg msg msg" "hops prompt display" "keys keys keys"';
  for (const [width, height] of [[320, 450], [390, 500], [320, 501], [390, 501], [500, 501], [344, 534], [430, 567], [500, 567]]) {
    for (const selector of ['.nl', '.nl:has(.nl-modes)']) {
      assert.equal(lastValue(selector, 'grid-template-areas', width, height), rows, `${selector} at ${width}x${height}`);
    }
    assert.equal(lastValue('.nl .nl-pad', 'display', width, height), 'contents', `.nl .nl-pad at ${width}x${height}`);
    assert.equal(lastValue('.nl-hops button', 'min-height', width, height), '44px', `.nl-hops button at ${width}x${height}`);
  }
  for (const [width, height] of [[320, 568], [390, 568], [500, 568]]) {
    for (const selector of ['.nl', '.nl:has(.nl-modes)']) {
      assert.notEqual(lastValue(selector, 'grid-template-areas', width, height), rows, `${selector} at ${width}x${height}`);
    }
  }
  const placements = mediaRules(css).filter(({ body }) => body.replace(/\s+/g, ' ').includes(`grid-template-areas: ${rows}`));
  assert.equal(placements.length, 1, `${placements.length} rules place the Hop button in the prompt's row`);
});

// The rows of a grid-template-areas value, each as its list of area names.
const areaRows = (areas) => [...(areas ?? '').matchAll(/"([^"]*)"/g)].map(([, row]) => row.trim().split(/\s+/));

// The grid that places the number line's display: the pad's own, or .nl's where the pad is display: contents. The pad's
// rules either name it inside .nl or stand alone, and the one inside .nl wins wherever it gives a value.
function displayGrid(tool, width, height) {
  const pad = (property) => lastValue('.nl .nl-pad', property, width, height) ?? lastValue('.nl-pad', property, width, height);
  return pad('display') === 'contents' ? lastValue(tool, 'grid-template-areas', width, height) : pad('grid-template-areas');
}

test('the Hop button sits in the display\'s row, left of it, in every number line layout, and .nl keeps no row of its own for it', () => {
  for (const [width, height] of [[390, 844], [768, 1024], [390, 760], [390, 640], [320, 568], [320, 480], [390, 540], [600, 900],
    [568, 320], [640, 360], [568, 361], [844, 390], [800, 520], [1024, 768], [1280, 800], [820, 1180], [1180, 820], [390, 470],
    [430, 567], [700, 935], [833, 967], [834, 968], [740, 360], [667, 375], [1280, 557]]) {
    for (const tool of ['.nl', '.nl:has(.nl-modes)']) {
      const at = `${tool} at ${width}x${height}`;
      const rows = areaRows(displayGrid(tool, width, height));
      const row = rows.find((names) => names.includes('display'));
      assert.ok(row, `no row holds the display ${at}`);
      assert.ok(row.includes('hops'), `the display's row ${row.join(' ')} has no hops ${at}`);
      assert.ok(row.lastIndexOf('hops') < row.indexOf('display'), `hops is not left of the display ${at}`);
      const pad = lastValue('.nl .nl-pad', 'display', width, height) ?? lastValue('.nl-pad', 'display', width, height);
      if (pad !== 'contents') {
        const own = areaRows(lastValue(tool, 'grid-template-areas', width, height)).flat();
        assert.ok(!own.includes('hops'), `${tool} keeps a hops row beside the pad's grid ${at}`);
      }
    }
  }
});

test('on its side up to 600px wide the disk table keeps its full height beside the open keypad, with the keys in two rows of six beside it', () => {
  const dk = '.dk:has(.keypad:not([hidden]))';
  const sideways = [];
  for (const [width, height] of [[568, 320], [480, 360], [480, 320], [533, 320], [600, 340], [600, 400], [500, 450], [600, 599]]) {
    const at = `at ${width}x${height}`;
    const areas = lastValue(dk, 'grid-template-areas', width, height);
    const rows = (areas ?? '').split('"').filter((row) => row.trim()).map((row) => row.trim().split(/\s+/));
    assert.ok(rows.length > 0, `${dk} sets no grid-template-areas ${at}`);
    for (const row of rows) assert.equal(row[0], 'table', `a row of ${areas} does not start with the table ${at}`);
    assert.ok(!rows.flat().includes('pad'), `${areas} keeps a pad area ${at}`);
    assert.ok(rows.at(-1).includes('keys'), `${areas} has no keys in its last row ${at}`);
    for (const row of rows) {
      row.forEach((area, column) => {
        if (rows[0][column] === 'table') assert.notEqual(area, 'keys', `${areas} puts keys in the table's column ${at}`);
      });
    }
    assert.equal(lastValue('.dk .keypad:not([hidden])', 'display', width, height), 'contents', `.keypad ${at}`);
    assert.equal(lastValue('.dk .keypad:not([hidden]) .keypad-keys', 'grid-template-columns', width, height), 'repeat(6, var(--key))',
      `.keypad-keys ${at}`);
    const key = /^(\d+(?:\.\d+)?)px$/.exec(lastValue(dk, '--key', width, height) ?? '');
    assert.ok(key && Number(key[1]) >= 44, `${dk} gets --key ${lastValue(dk, '--key', width, height)} ${at}`);
    assert.equal(lastValue(`${dk} .message-line`, 'contain', width, height), 'inline-size', `.message-line ${at}`);
    sideways.push(areas);
  }
  for (const [width, height] of [[390, 640], [320, 500], [360, 568], [500, 600], [667, 375], [640, 360], [1024, 768]]) {
    const areas = lastValue(dk, 'grid-template-areas', width, height);
    assert.ok(!sideways.includes(areas), `${dk} gets the sideways areas ${areas} at ${width}x${height}`);
  }
});

test('on its side up to 600px wide the open keypad\'s written problem packs its columns 4px apart, leaving the message its width', () => {
  const wf = '.dk:has(.keypad:not([hidden])) .wf';
  for (const [width, height] of [[480, 320], [480, 360], [533, 320], [568, 320], [600, 340], [600, 400]]) {
    assert.equal(lastValue(wf, 'column-gap', width, height), '4px', `${wf} at ${width}x${height}`);
    // The keys' rows can be wider than the columns above them, and the spare width would move the display off the edge.
    assert.equal(lastValue('.dk .keypad:not([hidden]) .keypad-display', 'justify-self', width, height), 'end',
      `.keypad-display at ${width}x${height}`);
  }
  for (const [width, height] of [[390, 640], [320, 600], [360, 568], [640, 360], [667, 375], [1024, 768]]) {
    assert.notEqual(lastValue(wf, 'column-gap', width, height), '4px', `${wf} at ${width}x${height}`);
  }
  // The adding refusal fits two lines only at the message's width: the display's and the 12px gap's.
  for (const [width, height] of [[480, 320], [480, 360]]) {
    assert.equal(lastValue('.dk .keypad:not([hidden]) .keypad-display', 'width', width, height), 'calc(2 * var(--key))',
      `.keypad-display at ${width}x${height}`);
    assert.equal(lastValue('.dk:has(.keypad:not([hidden]))', 'gap', width, height), '4px 12px', `.dk at ${width}x${height}`);
  }
});

test('on its side up to 600px wide the open keypad\'s Count it keeps 12px left of the display, so unbundles never move it', () => {
  const actions = '.dk:has(.keypad:not([hidden])) .dk-actions';
  for (const [width, height] of [[480, 320], [480, 360], [533, 320], [568, 320], [600, 340], [600, 400]]) {
    const at = `${actions} at ${width}x${height}`;
    assert.equal(lastValue(actions, 'grid-column', width, height), 'actions / display', at);
    assert.equal(lastValue(actions, 'justify-self', width, height), 'end', at);
    assert.equal(lastValue(actions, 'margin-right', width, height), 'calc(2 * var(--key) + 12px)', at);
  }
  for (const [width, height] of [[390, 640], [320, 600], [360, 568], [640, 360], [667, 375], [1024, 768]]) {
    assert.notEqual(lastValue(actions, 'grid-column', width, height), 'actions / display', `${actions} at ${width}x${height}`);
  }
});

test('on its side up to 600px wide the disk table keeps its drawing beside the written problem while the keypad is closed', () => {
  const areas = '"table wf ." "table wf prompt" "table wf msg" "table wf actions" "table wf ."';
  for (const [width, height] of [[568, 320], [480, 320], [480, 360], [533, 320], [600, 340], [600, 400], [500, 450], [500, 480],
    [600, 450], [600, 500], [600, 599]]) {
    assert.equal(lastValue('.dk', 'grid-template-areas', width, height), areas, `.dk at ${width}x${height}`);
  }
  for (const [width, height] of [[390, 640], [320, 500], [360, 568], [500, 600], [667, 375], [640, 360], [1024, 768]]) {
    assert.notEqual(lastValue('.dk', 'grid-template-areas', width, height), areas, `.dk at ${width}x${height}`);
  }
});

test('on an upright phone 320-500px wide from 501px tall up to 707-923px tall depending on the width, the open keypad\'s written problem, Count it and display sit beside the disk table', () => {
  const areas = '"table wf" "table actions" "table display" "prompt prompt" "msg msg" "keys keys"';
  const speaker = '.dk:has(.keypad:not([hidden])) .message-line .speaker';
  for (const [width, height] of [[320, 501], [360, 568], [390, 600], [450, 540], [500, 501], [500, 600], [320, 601], [450, 839],
    [500, 923]]) {
    assert.equal(lastValue('.dk:has(.keypad:not([hidden]))', 'grid-template-areas', width, height), areas, `.dk at ${width}x${height}`);
    assert.equal(lastValue(speaker, 'width', width, height), '40px', `speaker width at ${width}x${height}`);
    assert.equal(lastValue(speaker, 'height', width, height), '40px', `speaker height at ${width}x${height}`);
    // The invisible layer around the drawn speaker is what a finger hits.
    const inset = /^-(\d+)px$/.exec(lastValue(`${speaker}::before`, 'inset', width, height) ?? '');
    assert.ok(inset, `${speaker}::before sets no negative px inset at ${width}x${height}`);
    assert.ok(40 + 2 * Number(inset[1]) >= 44, `the speaker's touch area is ${40 + 2 * Number(inset[1])}px at ${width}x${height}`);
  }
  for (const [width, height] of [[320, 500], [320, 708], [501, 568], [568, 320], [390, 844], [320, 450]]) {
    assert.notEqual(lastValue('.dk:has(.keypad:not([hidden]))', 'grid-template-areas', width, height), areas, `.dk at ${width}x${height}`);
  }
});

test('on an upright phone 320-500px wide and 601px tall or more the disk table\'s open keypad puts its keys in two rows of six under the message', () => {
  const dk = '.dk:has(.keypad:not([hidden]))';
  const keys = 'repeat(6, min(var(--key), calc((100vw - 54px) / 6)))';
  const full = '"table table table" "wf prompt prompt" "wf msg msg" "wf actions display" "keys keys keys"';
  const beside = '"table wf" "table actions" "table display" "prompt prompt" "msg msg" "keys keys"';
  const at = (width, height) => [lastValue(dk, 'grid-template-areas', width, height),
    lastValue('.dk .keypad:not([hidden]) .keypad-keys', 'grid-template-columns', width, height)];
  // Beside the table the drawing is limited by the width, so each width band keeps the written problem's column only up
  // to the height where the full-width table draws at least as large.
  for (const [width, height] of [[320, 708], [340, 708], [341, 740], [360, 740], [361, 768], [405, 768], [406, 840], [450, 840],
    [451, 924], [500, 924], [390, 844], [320, 1200], [500, 1200]]) {
    assert.deepEqual(at(width, height), [full, keys], `.dk at ${width}x${height}`);
  }
  for (const [width, height] of [[320, 601], [340, 707], [341, 601], [360, 739], [361, 601], [405, 767], [406, 601], [450, 839],
    [451, 601], [500, 923], [390, 640]]) {
    assert.deepEqual(at(width, height), [beside, keys], `.dk at ${width}x${height}`);
  }
  for (let width = 320; width <= 500; width++) {
    assert.equal(at(width, 601)[0], beside, `.dk at ${width}x601`);
    assert.equal(at(width, 924)[0], full, `.dk at ${width}x924`);
  }
  for (const [width, height] of [[319, 640], [501, 700]]) {
    assert.ok(![full, beside].includes(at(width, height)[0]), `.dk at ${width}x${height}`);
  }
});

test('on an upright window 501-600px wide and 601px tall or more the disk table\'s open keypad keeps four rows of keys beside the message', () => {
  const dk = '.dk:has(.keypad:not([hidden]))';
  const areas = '"table table" "wf pad" "prompt pad" "msg pad" "actions pad"';
  for (let width = 501; width <= 600; width++) {
    for (const height of [601, 640, 740, 900, 1200]) {
      assert.equal(lastValue(dk, 'grid-template-areas', width, height), areas, `.dk at ${width}x${height}`);
      const keys = lastValue('.dk .keypad:not([hidden]) .keypad-keys', 'grid-template-columns', width, height) ?? '';
      assert.ok(!keys.startsWith('repeat(6,'), `.keypad-keys at ${width}x${height} has ${keys}`);
      // The longest refusal was measured at three lines at 22px, so a smaller message here would need measuring again.
      assert.equal(lastValue('.message', 'font-size', width, height), '22px', `.message at ${width}x${height}`);
      for (const selector of ['.dk .message', `${dk} .message`]) {
        assert.equal(lastValue(selector, 'font-size', width, height), null, `${selector} at ${width}x${height}`);
      }
    }
  }
  assert.notEqual(lastValue(dk, 'grid-template-areas', 500, 601), areas, '.dk at 500x601');
});

test('on an upright window over 600px wide, up to 768px wide or 873px tall, the disk table\'s open keypad keeps three lines of message, packing the panel only where it is short', () => {
  const dk = '.dk:has(.keypad:not([hidden]))';
  const panel = '"prompt prompt" "msg msg" "actions display" "keys keys"';
  const table = '"table wf" "table panel"';
  // The keys' three columns and their gaps fit the panel, two fifths of the width inside the tool's padding and gap.
  const fitted = 'min(72px, calc((40vw - 36px) / 3))';
  const key = (value, width) => (value === '44px' ? 44 : value === fitted ? Math.min(72, (0.4 * width - 36) / 3) : NaN);
  const px = (value) => Number((/^(\d+(?:\.\d+)?)px$/.exec(value ?? '') ?? [])[1]);
  const packed = [[601, 601], [601, 640], [601, 675], [601, 676], [601, 680], [601, 885], [700, 800], [768, 768], [768, 885], [640, 885], [769, 769], [769, 873],
    [800, 840], [873, 873]];
  const tall = [[601, 886], [601, 1366], [640, 1024], [700, 2000], [768, 886], [768, 1024], [768, 2000]];
  for (const [width, height] of [...packed, ...tall]) {
    const at = `at ${width}x${height}`;
    // The table keeps its box at every size: only the panel changes.
    assert.equal(lastValue('.dk', 'grid-template-areas', width, height), table, `.dk ${at}`);
    assert.equal(lastValue(dk, 'grid-template-areas', width, height), null, `${dk} ${at}`);
    const size = key(lastValue(dk, '--key', width, height), width);
    assert.ok(size >= 44, `${dk} gets --key ${lastValue(dk, '--key', width, height)} ${at}`);
    const font = lastValue(`${dk} .message`, 'font-size', width, height);
    assert.ok(px(font) >= 16, `the message is ${font} ${at}`);
    // Three lines of the 16px message at 1.25: the longest refusal measured three lines here.
    assert.equal(lastValue(`${dk} .message`, 'min-height', width, height), '3.75em', `the message's height ${at}`);
  }
  for (const [width, height] of packed) {
    const at = `at ${width}x${height}`;
    assert.equal(lastValue(`${dk} .dk-panel`, 'grid-template-areas', width, height), panel, `.dk-panel ${at}`);
    assert.equal(lastValue(dk, '--key', width, height), '44px', `${dk} --key ${at}`);
    assert.equal(lastValue(`${dk} .message-line`, 'contain', width, height), 'inline-size', `.message-line ${at}`);
    // Count it's column takes its label's width, so the 28px label stays on one line beside a narrower display.
    assert.equal(lastValue(`${dk} .dk-panel`, 'grid-template-columns', width, height), 'auto minmax(0, calc(2 * var(--key)))',
      `.dk-panel columns ${at}`);
    assert.equal(lastValue('.dk .keypad:not([hidden]) .keypad-display', 'width', width, height), null, `.keypad-display width ${at}`);
  }
  // Tall windows up to 768px wide keep the stacked panel and keys that fit it; only the message changes.
  for (const [width, height] of tall) {
    const at = `at ${width}x${height}`;
    assert.equal(lastValue(`${dk} .dk-panel`, 'grid-template-areas', width, height), null, `.dk-panel ${at}`);
    assert.equal(lastValue(dk, '--key', width, height), fitted, `${dk} --key ${at}`);
  }
  // The written problem, the prompt and Count it shrink only up to 675px tall, where the packed panel needs their room.
  const shrinks = [[`${dk} .wf-num`, 'font-size', '22px'], [`${dk} .dk-prompt`, 'font-size', '18px'],
    [`${dk} .dk-actions button`, 'font-size', '22px']];
  for (const [width, height] of [[601, 601], [601, 640], [601, 675], [660, 660], [675, 675]]) {
    for (const [selector, property, value] of shrinks) {
      assert.equal(lastValue(selector, property, width, height), value, `${selector} at ${width}x${height}`);
    }
  }
  for (const [width, height] of [[601, 676], [676, 676], [700, 800], [873, 873], [601, 1024], [768, 1024]]) {
    for (const [selector, property] of shrinks) {
      assert.equal(lastValue(selector, property, width, height), null, `${selector} at ${width}x${height}`);
    }
  }
  // 1px past each edge, on its side, and the tablets that measured clean keep today's panel and 72px keys.
  for (const [width, height] of [[769, 874], [769, 1024], [769, 2000], [874, 874], [874, 873], [700, 699], [810, 1080], [820, 1180]]) {
    const at = `at ${width}x${height}`;
    assert.equal(lastValue(dk, '--key', width, height), null, `${dk} --key ${at}`);
    for (const selector of ['.dk .message', `${dk} .message`]) {
      assert.equal(lastValue(selector, 'font-size', width, height), null, `${selector} ${at}`);
    }
    assert.equal(lastValue(`${dk} .dk-panel`, 'grid-template-areas', width, height), null, `.dk-panel ${at}`);
    assert.equal(lastValue(`${dk} .wf-num`, 'font-size', width, height), null, `.wf-num ${at}`);
    if (width <= height) assert.equal(lastValue('.dk', 'grid-template-areas', width, height), table, `.dk ${at}`);
  }
});

test('the written problem\'s column headings beside the disk table are 14px or more at every window size', () => {
  const sizes = mediaRules(css)
    .filter(({ selector }) => selectorItems(selector).some((item) => item.endsWith('.wf-head')))
    .flatMap(({ media, selector, body }) => body.split(';').map((d) => d.trim().replace(/\s+/g, ' '))
      .filter((d) => d.startsWith('font-size:'))
      .map((d) => ({ media, selector, value: d.slice('font-size:'.length).trim() })));
  assert.ok(sizes.length > 0, 'no .wf-head rule sets font-size');
  for (const { media, selector, value } of sizes) {
    const where = `${selector} { font-size: ${value} } ${media === null ? 'outside every @media' : `in @media ${media}`}`;
    const size = /^(\d+(?:\.\d+)?)px$/.exec(value);
    assert.ok(size, `${where} is not a px value`);
    assert.ok(Number(size[1]) >= 14, `${where} is under 14px`);
  }
});

test('the disk table\'s drawn column labels take their size from the view, which follows the drawing\'s scale', () => {
  const sizes = mediaRules(css)
    .filter(({ selector }) => selectorItems(selector).some((item) => item.endsWith('.dk-label')))
    .flatMap(({ media, selector, body }) => body.split(';').map((d) => d.trim().replace(/\s+/g, ' '))
      .filter((d) => d.startsWith('font-size:'))
      .map((d) => ({ media, selector, value: d.slice('font-size:'.length).trim() })));
  assert.ok(sizes.length > 0, 'no .dk-label rule sets font-size');
  for (const { media, selector, value } of sizes) {
    const where = `${selector} { font-size: ${value} } ${media === null ? 'outside every @media' : `in @media ${media}`}`;
    assert.equal(value, 'var(--dk-label-size)', where);
  }
});

test('the Mission screen\'s short-phone sizes come back at 846, 866 and 886px tall on upright phones up to 500px wide', () => {
  const groups = [
    [
      ['.mission .mission-info h1', 'font-size: 32px'],
      ['.mission-info .notice', 'font-size: 16px'],
      ['.mission-info .notice', 'line-height: 1.2'],
      ['.mission .goal', 'padding-bottom: 8px'],
      ['.mission .goal h2', 'line-height: 1'],
    ],
    [
      ['.mission :is(.place, .ore)', 'font-size: 22px'],
      ['.mission:has(.mission-info .notice) .goal .start', 'min-height: 48px'],
      ['.mission:has(.mission-info .notice) .goal .start', 'font-size: 22px'],
    ],
    [
      ['.mission', 'row-gap: 8px'],
      ['.mission:has(.mission-info .notice)', 'row-gap: 4px'],
      ['.mission-story', 'font-size: 14px'],
    ],
  ];
  const expect = (applying, width, height) => groups.forEach((group, i) => {
    for (const [selector, declaration] of group) {
      assert.equal(declares(selector, [declaration], width, height), applying.includes(i + 1),
        `group ${i + 1}: ${selector} { ${declaration} } at ${width}x${height}`);
    }
  });
  for (const width of [320, 390, 500]) {
    expect([1, 2, 3], width, 845);
    for (const height of [846, 865]) expect([2, 3], width, height);
    for (const height of [866, 885]) expect([3], width, height);
    for (const height of [886, 900]) expect([], width, height);
  }
  expect([1, 2, 3], 844, 390);
  expect([1, 2, 3], 568, 320);
  expect([], 501, 860);
});

// A ring's reach past a button's edge is its outline width plus its offset.
const HOME_RING = '.home :is(button, a):focus-visible';
const ringWidth = () => Number(/^(\d+)px solid var\(--gold\)$/.exec(topLevelValue(HOME_RING, 'outline'))[1]);
const pxValue = (value) => (value === '0' ? 0 : Number(/^(-?\d+)px$/.exec(value ?? '')?.[1] ?? NaN));

// The value the most specific of these selectors, listed least specific first, gets for the property in a window this
// size, read from its longhand or its shorthand; 0 when none sets it.
const LONGHANDS = {
  'row-gap': ['gap', (values) => values[0]],
  'column-gap': ['gap', (values) => values[1] ?? values[0]],
  'padding-bottom': ['padding', (values) => values[2] ?? values[0]],
  'margin-bottom': ['margin', (values) => values[2] ?? values[0]],
};
function cascadedPx(selectors, property, width, height) {
  const [shorthand, pick] = LONGHANDS[property] ?? [null, null];
  for (const selector of [...selectors].reverse()) {
    let value = null;
    for (const { media, selector: s, body } of mediaRules(css)) {
      if ((media !== null && !matches(media, width, height)) || !selectorItems(s).includes(selector)) continue;
      for (const given of body.split(';').map((d) => d.trim().replace(/\s+/g, ' '))) {
        if (given.startsWith(`${property}:`)) value = given.slice(property.length + 1).trim();
        else if (shorthand && given.startsWith(`${shorthand}:`)) value = pick(given.slice(shorthand.length + 1).trim().split(' '));
      }
    }
    if (value !== null) {
      const n = pxValue(value);
      assert.ok(!Number.isNaN(n), `${selector} { ${property}: ${value} } is not the px value this test reads`);
      return n;
    }
  }
  return 0;
}

test('every other button and link on a .home screen gets the gold ring at 3px, before the start and story screens\' own', () => {
  const rules = topLevelRules(css);
  const general = rules.filter((r) => r.selector === HOME_RING);
  assert.equal(general.length, 1);
  const declarations = general[0].body.split(';').map((d) => d.trim().replace(/\s+/g, ' '));
  assert.ok(declarations.includes('outline: 4px solid var(--gold)'));
  const offset = /^outline-offset: (\d+)px$/.exec(declarations.find((d) => d.startsWith('outline-offset:')) ?? '');
  assert.ok(offset, 'outline-offset should be whole px');
  assert.ok(4 + Number(offset[1]) <= 7, `a 4px ring plus ${offset[1]}px reaches the 8px gaps`);
  for (const own of ['.start-screen button:focus-visible', '.story-screen button:focus-visible']) {
    const index = rules.findIndex((r) => r.selector === own);
    assert.ok(index > rules.indexOf(general[0]), `${own} comes before ${HOME_RING}, so it no longer wins`);
    assert.ok(rules[index].body.replace(/\s+/g, ' ').includes('outline-offset: 4px'), `${own} lost its 4px offset`);
  }
});

test('Tab scrolls a .home screen far enough to show the whole ring of every focused button and link', () => {
  const margin = /^(\d+)px$/.exec(topLevelValue('.home :is(button, a)', 'scroll-margin'));
  assert.ok(margin, '.home :is(button, a) should set scroll-margin to one whole px value');
  for (const ring of ['.home > .home-button:focus-visible', HOME_RING, '.start-screen button:focus-visible',
    '.story-screen button:focus-visible', '.map-go:focus-visible', '.method .how:focus-visible']) {
    const width = /^(\d+)px solid var\(--gold\)$/.exec(topLevelValue(ring, 'outline'));
    assert.ok(width, `${ring} should draw a whole px gold outline`);
    const reach = Number(width[1]) + pxValue(topLevelValue(ring, 'outline-offset'));
    assert.ok(reach <= Number(margin[1]), `${ring} reaches ${reach}px, past the ${margin[1]}px scroll margin`);
  }
  const setters = mediaRules(css).filter(({ body }) => /(^|;)\s*scroll-(margin|padding)[\w-]*\s*:/.test(body));
  assert.deepEqual(setters.map(({ media, selector }) => [media, selector]), [[null, '.home :is(button, a)']]);
  const declarations = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/scroll-(margin|padding)[\w-]*\s*:/g);
  assert.equal(declarations.length, 1, 'something outside a plain or @media rule sets a scroll margin or padding');
});

const MISSION_RING_SIZES = [[1280, 800], [1024, 768], [390, 844], [390, 886], [390, 760], [390, 714], [390, 700], [320, 640], [320, 568],
  [500, 567], [390, 540], [320, 501], [844, 390], [667, 375], [667, 374], [568, 320], [740, 360]];

const missionButtonRing = (warning) => ['.home :is(button, a):focus-visible', '.mission .mission-buttons button:focus-visible',
  ...(warning ? ['.mission:has(.mission-info .notice) .mission-buttons button:focus-visible'] : [])];

const missionButtonGaps = (warning) => ['.mission-buttons', '.mission .mission-buttons',
  ...(warning ? ['.mission:has(.mission-info .notice) .mission-buttons'] : [])];

test('a focused Mission button\'s ring stops short of the buttons beside, above and below it at every size, with and without a warning', () => {
  const rowGaps = new Set();
  for (const [width, height] of MISSION_RING_SIZES) {
    for (const warning of [false, true]) {
      const reach = ringWidth() + cascadedPx(missionButtonRing(warning), 'outline-offset', width, height);
      const rowGap = cascadedPx(missionButtonGaps(warning), 'row-gap', width, height);
      const columnGap = cascadedPx(missionButtonGaps(warning), 'column-gap', width, height);
      rowGaps.add(rowGap);
      const at = `${width}x${height}${warning ? ' with a warning' : ''}`;
      assert.ok(reach < rowGap, `the ring reaches ${reach}px across a ${rowGap}px row gap at ${at}`);
      assert.ok(reach < columnGap, `the ring reaches ${reach}px across a ${columnGap}px column gap at ${at}`);
    }
  }
  for (const gap of [2, 4, 10]) assert.ok(rowGaps.has(gap), `no size checked has the ${gap}px row gap`);
});

// The speaker line is taken to be no taller than its speaker, so the speaker sits as close to Go as the line does. Go sits
// above the Mission buttons with the drawing's row between them, which can be 0px tall; on its side the goal shares
// the drawing's row, so only one row gap separates them.
test('the goal\'s speaker and Go keep their rings clear of each other and of the Mission buttons at every size, with and without a warning', () => {
  const ring = ['.home :is(button, a):focus-visible', '.goal :is(.speaker, .start):focus-visible',
    '.mission .goal :is(.speaker, .start):focus-visible'];
  const goal = (warning) => ['.goal', '.mission .goal', ...(warning ? ['.mission:has(.mission-info .notice) .goal'] : [])];
  const rows = (warning) => ['.home', '.mission', ...(warning ? ['.mission:has(.mission-info .notice)'] : [])];
  let tightest = Infinity;
  for (const [width, height] of MISSION_RING_SIZES) {
    for (const warning of [false, true]) {
      const reach = ringWidth() + cascadedPx(ring, 'outline-offset', width, height);
      const speakerToGo = cascadedPx(goal(warning), 'row-gap', width, height)
        + cascadedPx(['.goal .speaker-line', '.mission .goal .speaker-line'], 'margin-bottom', width, height);
      const rowGaps = width >= height ? 1 : 2;
      const goToButtons = cascadedPx(goal(warning), 'padding-bottom', width, height)
        + rowGaps * cascadedPx(rows(warning), 'row-gap', width, height);
      const buttonReach = ringWidth() + cascadedPx(missionButtonRing(warning), 'outline-offset', width, height);
      const at = `${width}x${height}${warning ? ' with a warning' : ''}`;
      assert.ok(reach < speakerToGo, `the speaker and Go rings reach ${reach}px across their ${speakerToGo}px gap at ${at}`);
      assert.ok(reach < goToButtons, `Go's ring reaches ${reach}px across its ${goToButtons}px gap to the buttons at ${at}`);
      assert.ok(buttonReach < goToButtons, `a Mission button's ring reaches ${buttonReach}px across ${goToButtons}px to Go at ${at}`);
      tightest = Math.min(tightest, speakerToGo, goToButtons);
    }
  }
  // The 501-567px upright block with a warning puts Go 2px above the buttons.
  assert.equal(cascadedPx(goal(true), 'padding-bottom', 390, 540) + 2 * cascadedPx(rows(true), 'row-gap', 390, 540), 2);
  assert.equal(tightest, 2);
});

// The narrowed bar's column is only as wide as the problem's words, so the problem's ring sits one gap from Home and the
// stats.
const PROBLEM_RING = '#app :is(h1, h2, p.problem)[tabindex="-1"]:focus-visible > .focus-text';

test('the focused problem\'s ring stops short of Home and the stats across the narrowed sideways bar\'s gaps, and keeps 3px elsewhere', () => {
  const width = Number(/^(\d+)px solid var\(--gold\)$/.exec(topLevelValue(PROBLEM_RING, 'outline'))[1]);
  const cases = [
    ['.play:has(.lesson .how)', [[568, 320], [600, 360], [640, 360], [667, 375], [739, 360], [739, 500]],
      [[567, 320], [740, 360], [844, 390], [568, 501], [390, 844], [1024, 768]]],
    ['.play:has(.lesson .lesson-line)', [[480, 320], [533, 320], [568, 320], [640, 360], [666, 375], [666, 500]],
      [[667, 375], [740, 360], [844, 390], [320, 568], [390, 844], [1024, 768]]],
    ['.play:has(.mine-label)', [[480, 320], [533, 320], [480, 450], [520, 450], [567, 500]],
      [[568, 320], [740, 360], [844, 390], [320, 568], [390, 844], [1024, 768]]],
  ];
  for (const [play, narrowed, usual] of cases) {
    const ring = [PROBLEM_RING, `#app ${play} > .bar > p.problem[tabindex="-1"]:focus-visible > .focus-text`];
    for (const [w, h] of narrowed) {
      const reach = width + cascadedPx(ring, 'outline-offset', w, h);
      const gap = cascadedPx(['.bar', `${play} > .bar`], 'column-gap', w, h);
      assert.ok(reach < gap, `the ring reaches ${reach}px across a ${gap}px gap in ${play} at ${w}x${h}`);
    }
    for (const [w, h] of usual) assert.equal(cascadedPx(ring, 'outline-offset', w, h), 3, `${play} at ${w}x${h}`);
  }
  assert.equal(topLevelValue(PROBLEM_RING, 'outline-offset'), '3px');
});

test('a focused Base slot gets the gold ring inside its own edge', () => {
  const selector = '.base-scene .base-slot:focus-visible';
  assert.equal(topLevelValue(selector, 'outline'), '4px solid var(--gold)');
  assert.ok(pxValue(topLevelValue(selector, 'outline-offset')) <= -4, 'the slot\'s ring reaches past its edge');
});

test('on its side 501-557px tall the number line takes 56px keys and its pad keeps the 236px width of the 72px keys', () => {
  for (const [width, height] of [[568, 501], [800, 501], [667, 530], [1280, 557]]) {
    assert.equal(lastValue('.nl', '--key', width, height), '56px', `.nl at ${width}x${height}`);
    assert.equal(lastValue('.nl .nl-pad', 'min-width', width, height), '236px', `.nl .nl-pad at ${width}x${height}`);
    assert.equal(lastValue('.nl .nl-prompt', 'max-width', width, height), '236px', `.nl .nl-prompt at ${width}x${height}`);
  }
  for (const [width, height] of [[800, 558], [1280, 800], [1024, 768], [640, 360], [568, 320]]) {
    assert.notEqual(lastValue('.nl', '--key', width, height), '56px', `.nl at ${width}x${height}`);
  }
});

test('on its side 361-500px tall the number line\'s pad keeps the 158px width of the prompt\'s cap, so the keys never move 3px when the prompt changes', () => {
  const cap = 'calc(3 * var(--key) + 20px)';
  for (const [width, height] of [[568, 361], [500, 400], [568, 375], [639, 381], [667, 375], [740, 400], [844, 390],
    [900, 480], [932, 500]]) {
    assert.equal(lastValue('.nl .nl-pad', 'min-width', width, height), cap, `.nl .nl-pad at ${width}x${height}`);
    assert.equal(lastValue('.nl-prompt', 'max-width', width, height), cap, `.nl-prompt at ${width}x${height}`);
    assert.equal(toolKey('.nl', width, height), '46px', `.nl at ${width}x${height}`);
  }
  for (const [width, height] of [[568, 360], [640, 360]]) {
    assert.equal(lastValue('.nl .nl-pad', 'display', width, height), 'contents', `.nl .nl-pad at ${width}x${height}`);
  }
  for (const [width, height] of [[568, 501], [1280, 557]]) {
    assert.equal(lastValue('.nl .nl-pad', 'min-width', width, height), '236px', `.nl .nl-pad at ${width}x${height}`);
  }
  for (const [width, height] of [[1024, 768], [390, 844], [360, 640], [320, 568], [600, 900]]) {
    assert.notEqual(lastValue('.nl .nl-pad', 'min-width', width, height), cap, `.nl .nl-pad at ${width}x${height}`);
  }
});

test('on its side over 600px wide break apart and number bonds take 46px keys at 501-511px tall and 56px at 512-575px, and keep the 256px prompt of the 72px keys', () => {
  const prompt = ':is(.ba, .nb) .ba-prompt';
  for (const tool of ['.ba', '.nb']) {
    for (const [width, height] of [[601, 501], [800, 501], [640, 511], [1280, 511]]) {
      assert.equal(toolKey(tool, width, height), '46px', `${tool} at ${width}x${height}`);
      assert.equal(lastValue(prompt, 'width', width, height), '256px', `${prompt} at ${width}x${height}`);
    }
    for (const [width, height] of [[601, 512], [667, 530], [800, 540], [1280, 557], [601, 558], [800, 570], [1280, 575]]) {
      assert.equal(toolKey(tool, width, height), '56px', `${tool} at ${width}x${height}`);
      assert.equal(lastValue(prompt, 'width', width, height), '256px', `${prompt} at ${width}x${height}`);
    }
    for (const [width, height] of [[800, 576], [1280, 576], [1280, 800], [1024, 768]]) {
      assert.equal(toolKey(tool, width, height), '72px', `${tool} at ${width}x${height}`);
      assert.notEqual(lastValue(prompt, 'width', width, height), '256px', `${prompt} at ${width}x${height}`);
    }
    for (const [width, height] of [[600, 501], [600, 557], [568, 520], [640, 360], [568, 320]]) {
      assert.equal(toolKey(tool, width, height), '46px', `${tool} at ${width}x${height}`);
    }
    assert.equal(toolKey(tool, 390, 844), '56px', `${tool} at 390x844`);
    assert.notEqual(lastValue(prompt, 'width', 390, 844), '256px', `${prompt} at 390x844`);
  }
});

test('on its side over 600px wide and 501-603px tall break apart and number bonds draw the prompt at 20px, so a borrowing three-digit question keeps to two lines', () => {
  const prompt = ':is(.ba, .nb) .ba-prompt';
  for (const [width, height] of [[601, 501], [800, 501], [800, 539], [800, 540], [1280, 557], [601, 558], [800, 603], [1280, 603]]) {
    assert.equal(lastValue(prompt, 'font-size', width, height), '20px', `${prompt} at ${width}x${height}`);
  }
  for (const [width, height] of [[800, 604], [1280, 800], [1024, 768], [800, 500], [600, 520], [600, 603], [390, 844]]) {
    assert.notEqual(lastValue(prompt, 'font-size', width, height), '20px', `${prompt} at ${width}x${height}`);
  }
});

test('on an upright window over 600px wide and up to 655px tall break apart and number bonds take 56px keys, and only the sideways 56px keys keep the 256px prompt of the 72px keys', () => {
  const prompt = ':is(.ba, .nb) .ba-prompt';
  // 800x540 is in the sideways block; 656x655 and 700x655 are sideways and over its 557px.
  const inside = [[601, 601], [601, 602], [601, 633], [620, 633], [601, 655], [640, 655], [655, 655], [800, 540]];
  const outside = [[601, 656], [655, 656], [656, 656], [601, 900], [700, 900], [768, 1024], [656, 655], [700, 655]];
  for (const tool of ['.ba', '.nb']) {
    for (const [width, height] of inside) {
      assert.equal(toolKey(tool, width, height), '56px', `${tool} at ${width}x${height}`);
      // Upright, the two rows of six keys reach 793px tall, so the prompt takes their auto width.
      assert.equal(lastValue(prompt, 'width', width, height), width > height ? '256px' : 'auto', `${prompt} at ${width}x${height}`);
    }
    for (const [width, height] of outside) {
      assert.equal(toolKey(tool, width, height), '72px', `${tool} at ${width}x${height}`);
      assert.notEqual(lastValue(prompt, 'width', width, height), '256px', `${prompt} at ${width}x${height}`);
    }
    for (const [width, height] of [[600, 601], [600, 655]]) {
      assert.equal(toolKey(tool, width, height), '56px', `${tool} at ${width}x${height}`);
      assert.notEqual(lastValue(prompt, 'width', width, height), '256px', `${prompt} at ${width}x${height}`);
    }
  }
});

test('an upright window 501-833px wide gets the short-phone number line, with the Hop button in the prompt\'s row and two rows of six keys, up to each width step\'s bound', () => {
  const rows = '"line line line" "msg msg msg" "hops prompt display" "keys keys keys"';
  const compact = (width, height) => ['.nl', '.nl:has(.nl-modes)']
    .every((selector) => lastValue(selector, 'grid-template-areas', width, height) === rows)
    && lastValue('.nl .keypad-keys', 'grid-template-columns', width, height) === 'repeat(6, var(--key))'
    && declares('.nl', ['--key: 56px', 'gap: 6px', 'padding-bottom: 8px'], width, height);
  const bounds = [[600, 911], [700, 935], [800, 959], [833, 967]];
  for (const [width, height] of [[501, 502], [600, 620], [600, 700], ...bounds, [833, 900]]) {
    assert.ok(compact(width, height), `compact at ${width}x${height}`);
  }
  for (const [width, height] of [...bounds.map(([w, h]) => [w, h + 1]), [834, 835], [768, 1024], [600, 1000]]) {
    for (const selector of ['.nl', '.nl:has(.nl-modes)']) {
      assert.notEqual(lastValue(selector, 'grid-template-areas', width, height), rows, `${selector} at ${width}x${height}`);
    }
    assert.notEqual(lastValue('.nl .keypad-keys', 'grid-template-columns', width, height), 'repeat(6, var(--key))',
      `.nl .keypad-keys at ${width}x${height}`);
  }
});

test('on an upright window 501-833px wide the Hop button, the prompt and the display take only the keys\' width, centred on them, up to each width step\'s bound', () => {
  // Half of what .nl's content (the window less its 12px sides) leaves beside six keys and their five 6px gaps.
  const margin = 'calc((100vw - 24px - (6 * var(--key) + 30px)) / 2)';
  for (const [width, height] of [[501, 700], [501, 911], [600, 750], [600, 911], [601, 800], [601, 935], [700, 800], [700, 935],
    [701, 850], [701, 959], [800, 900], [800, 959], [833, 900], [833, 967]]) {
    const at = `at ${width}x${height}`;
    assert.equal(lastValue('.nl-hops', 'margin-left', width, height), margin, `.nl-hops ${at}`);
    assert.equal(lastValue('.nl .keypad-display', 'margin-right', width, height), margin, `.nl .keypad-display ${at}`);
    assert.equal(lastValue('.nl', 'padding', width, height), '0 12px 12px', `.nl ${at}`);
    assert.ok(declares('.nl .keypad-keys', ['grid-template-columns: repeat(6, var(--key))'], width, height), `.nl .keypad-keys columns ${at}`);
    assert.equal(lastValue('.nl .keypad-keys', 'gap', width, height), '6px', `.nl .keypad-keys gap ${at}`);
  }
  for (const [width, height] of [[500, 700], [500, 900], [390, 844], [600, 912], [700, 936], [800, 960], [833, 968], [834, 835],
    [834, 900], [768, 1024], [800, 501], [1280, 800]]) {
    assert.notEqual(lastValue('.nl-hops', 'margin-left', width, height), margin, `.nl-hops at ${width}x${height}`);
    assert.notEqual(lastValue('.nl .keypad-display', 'margin-right', width, height), margin, `.nl .keypad-display at ${width}x${height}`);
  }
});

test('a Mission screen with a warning gives up 8px of top and bottom padding only on upright phones 360-411px wide and 568-577px tall', () => {
  const selector = '.mission:has(.mission-info .notice)';
  for (const property of ['padding-top', 'padding-bottom']) {
    for (const [width, height] of [[360, 568], [389, 568], [390, 568], [400, 568], [411, 568], [360, 577], [390, 577],
      [411, 577], [375, 572], [400, 572]]) {
      assert.equal(lastValue(selector, property, width, height), '8px', `${property} at ${width}x${height}`);
    }
    for (const [width, height] of [[412, 568], [412, 577], [360, 578], [389, 578], [390, 578], [411, 578], [360, 567],
      [390, 567], [411, 567], [375, 667], [390, 640], [390, 844]]) {
      assert.equal(lastValue(selector, property, width, height), null, `${property} at ${width}x${height}`);
    }
    for (const [width, height] of [[375, 572], [400, 572]]) {
      assert.equal(lastValue('.mission', property, width, height), null, `.mission ${property} at ${width}x${height}`);
    }
  }
});

test('a zoomed page lets pinch through on the play screen, which otherwise blocks every gesture', () => {
  const zoomed = topLevelRules(css).filter((r) => r.selector === '.zoomed .play');
  assert.equal(zoomed.length, 1);
  assert.ok(zoomed[0].body.split(';').map((d) => d.trim().replace(/\s+/g, ' ')).includes('touch-action: manipulation'));
  assert.equal(topLevelValue('.play', 'touch-action'), 'none');
});

// Practice's Topic row holds up to ten buttons where the Level row held five. Measured in Chromium, these rules keep
// Start on screen at every size where the five levels left it on screen; this pins the arithmetic they rest on.
test('ten topic buttons take one row from 584px wide and two rows of five below, giving back the height the second row takes', () => {
  const ROW = '.choice-row:has(> :nth-child(6))';
  const BUTTON = `${ROW} button`;
  const PRACTICE = '.home:has(.choice-row > :nth-child(6))';
  const reach = ringWidth() + pxValue(topLevelValue(HOME_RING, 'outline-offset'));
  const sides = 2 * pxValue(topLevelValue('.home', 'padding'));
  for (const [width, height] of [[584, 700], [768, 1024], [1024, 768], [1366, 1024]]) {
    const at = `${width}x${height}`;
    assert.equal(lastValue(ROW, 'flex-wrap', width, height), 'nowrap', at);
    const gap = pxValue(lastValue(ROW, 'gap', width, height));
    assert.ok(gap > reach, `a ${reach}px ring crosses the ${gap}px gap at ${at}`);
    assert.ok(10 * pxValue(lastValue(BUTTON, 'min-width', width, height)) + 9 * gap + sides <= width, `ten don't fit at ${at}`);
  }
  for (const [width, height] of [[320, 568], [360, 640], [500, 900], [568, 320], [583, 700]]) {
    const at = `${width}x${height}`;
    const gap = pxValue(lastValue(ROW, 'gap', width, height));
    assert.ok(gap > reach, `a ${reach}px ring crosses the ${gap}px gap at ${at}`);
    const widest = pxValue(lastValue(BUTTON, 'max-width', width, height));
    assert.equal(pxValue(lastValue(ROW, 'max-width', width, height)), 5 * widest + 4 * gap, `five to a row at ${at}`);
    assert.ok(5 * pxValue(lastValue(BUTTON, 'min-width', width, height)) + 4 * gap + sides <= 320, `five don't fit 320px at ${at}`);
    const twoRows = 2 * pxValue(lastValue(BUTTON, 'min-height', width, height)) + gap;
    const levelsRow = pxValue(lastValue('.choice-row button', 'min-height', width, height));
    const homeGaps = 5 * (pxValue(lastValue('.home', 'gap', width, height)) - pxValue(lastValue(PRACTICE, 'gap', width, height)));
    const headings = 3 * pxValue(lastValue('.choice h2', 'margin', width, height).split(' ')[0]);
    assert.equal(lastValue(`${PRACTICE} .choice h2`, 'margin-top', width, height), '0', at);
    const start = pxValue(lastValue('.start', 'min-height', width, height)) - pxValue(lastValue(`${PRACTICE} .start`, 'min-height', width, height));
    assert.ok(homeGaps + headings + start >= twoRows - levelsRow, `the two rows take ${twoRows - levelsRow}px more at ${at}`);
  }
});
