import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// The image build (`Dockerfile`) rewrites the page's two local references to
// load under a version folder, and every module then resolves under it. These
// tests pin what that rewrite relies on.

const root = fileURLToPath(new URL('..', import.meta.url));
const srcDir = join(root, 'src');
const read = (path) => readFileSync(join(root, path), 'utf8');
const modules = readdirSync(srcDir, { recursive: true })
  .filter((name) => name.endsWith('.js'))
  .map((name) => join('src', name));

test('index.html refers to exactly the two local files the image build versions', () => {
  const html = read('index.html');
  const local = [...html.matchAll(/\b(?:href|src)="([^"]*)"/g)]
    .map((match) => match[1])
    .filter((ref) => !/^[a-z][a-z0-9+.-]*:/i.test(ref));
  for (const ref of local) {
    assert.ok(['./style.css', './src/main.js'].includes(ref),
      `index.html refers to "${ref}": the Dockerfile versions only ./style.css and ./src/main.js, so add a rewrite there for any other local file`);
  }
  for (const attr of ['href="./style.css"', 'src="./src/main.js"']) {
    assert.equal(html.split(attr).length - 1, 1,
      `index.html must hold ${attr} exactly once: the Dockerfile rewrites it to a versioned path and fails the build when it can't`);
  }
});

test('every module imports through a relative path inside src/', () => {
  const imports = /^\s*(?:import|export)\b[^;'"]*?\bfrom\s*(['"])(.*?)\1|^\s*import\s*(['"])(.*?)\3/gm;
  for (const file of modules) {
    for (const match of read(file).matchAll(imports)) {
      const spec = match[2] ?? match[4];
      assert.match(spec, /^\.\.?\//,
        `${file} imports "${spec}": the image loads modules under a version folder, so only ./ or ../ imports stay inside it`);
      const target = relative(srcDir, resolve(root, dirname(file), spec));
      assert.ok(!target.startsWith('..') && !target.startsWith(sep),
        `${file} imports "${spec}", outside src/: the image versions only src/ and style.css, so that file would not load`);
    }
  }
});

test('no module loads code at run time', () => {
  for (const file of modules) {
    assert.ok(!read(file).includes('import('),
      `${file} contains import(: this test can't see where a dynamic import points, so it could load from outside the image's version folder`);
  }
});

test('style.css loads no other file', () => {
  assert.ok(!read('style.css').includes('url('),
    'style.css contains url(: the image versions only style.css and src/, so a file it points at would not load under the version folder');
});
