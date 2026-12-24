import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const {COUNT, shapes, place, words} = createRequire(import.meta.url)('../journey.js');

test('every scene on the home and pitch pages names a complete, drawable shape', async () => {
  const forms = shapes();
  for (const name of ['index.html', 'pitch.html']) {
    const html = await readFile(new URL('../' + name, import.meta.url), 'utf8');
    const scenes = html.match(/<section class="scene/g) || [], named = [...html.matchAll(/<section class="scene[^"]*" data-shape="([^"]+)"/g)].map(m => m[1]);
    assert.equal(named.length, scenes.length, name);
    assert.ok(named.length > 1 && named.every(shape => forms[shape]), name);
    assert.match(html, /id="journeyDots"/); assert.match(html, /id="journeyMotion"/); assert.match(html, /src="journey\.js"/);
  }
  for (const [name, form] of Object.entries(forms)) {
    assert.equal(form.length, COUNT, name);
    assert.ok(form.every(([x, y]) => Math.abs(x) < 1.3 && Math.abs(y) < 1.3), name);
  }
});
test('scrolling moves through the scenes in order, and words are rarely missing', () => {
  const view = 800, hold = 608, tops = Array.from({length: 7}, (_, i) => i * hold);
  let last = -1, empty = 0, steps = 0;
  for (let y = 0; y <= 6 * hold + view * .28; y += 8) { const at = place(tops.map(t => t - y), view); assert.ok(at >= last); last = at; steps++; if (tops.every((_, i) => words(at, i) < .35)) empty++; }
  assert.equal(place(tops, view), 0);
  assert.equal(last, 6);
  assert.ok(empty / steps < .08);
  tops.forEach((top, i) => { const at = place(tops.map(t => t - top - (i ? view * .2 : 0)), view); assert.equal(at, i); assert.equal(words(at, i), 1); });
});
test('the page stays readable without the script and makes no requests', async () => {
  const css = await readFile(new URL('../journey.css', import.meta.url), 'utf8'), js = await readFile(new URL('../journey.js', import.meta.url), 'utf8');
  assert.match(css, /\.is-flowing \.scene--night\{color/);
  assert.doesNotMatch(css, /(^|\n)\.scene[^{]*\{[^}]*opacity:0/);
  assert.match(js, /prefers-reduced-motion/);
  assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|https?:/);
});
