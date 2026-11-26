import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
