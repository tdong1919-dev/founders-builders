import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {COUNT, LIGHT, shapes, threads, place, words} = createRequire(import.meta.url)('../home-journey.js');

test('every scene has a light and a complete, drawable shape', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const forms = shapes();
  assert.equal((html.match(/<section class="scene/g) || []).length, LIGHT.length);
  assert.equal(forms.length, LIGHT.length);
  for (const form of forms) {
    assert.equal(form.length, COUNT);
    assert.ok(form.every(([x, y]) => Math.abs(x) < 1.3 && Math.abs(y) < 1.3));
    assert.ok(threads(form).every(([a, b]) => a < COUNT && b < COUNT));
  }
});
test('scrolling moves through the scenes in order and always shows words when a scene holds', () => {
  const view = 800, tops = [0, 900, 2100, 3300, 4500, 5700, 6900];
  let last = -1;
  for (let y = 0; y < 7300; y += 50) { const at = place(tops.map(t => t - y), view); assert.ok(at >= last); last = at; }
  assert.equal(place(tops, view), 0);
  assert.equal(last, 6);
  tops.forEach((top, i) => { const at = place(tops.map(t => t - top), view); assert.equal(at, i); assert.equal(words(at, i), 1); });
});
test('the page stays readable without the script and makes no requests', async () => {
  const css = await readFile(new URL('../home.css', import.meta.url), 'utf8'), js = await readFile(new URL('../home-journey.js', import.meta.url), 'utf8');
  assert.match(css, /\.is-flowing \.scene--night\{color/);
  assert.doesNotMatch(css, /(^|\n)\.scene[^{]*\{[^}]*opacity:0/);
  assert.match(js, /prefers-reduced-motion/);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|https?:/);
});
