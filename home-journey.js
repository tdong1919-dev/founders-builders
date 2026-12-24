/* Home page journey. The scroll position decides the light, the shape the dots make and which words show.
   Presentation only: no accounts, storage, analytics or requests. */
(function (root) {
  'use strict';
  const COUNT = 230;
  // Morning, day, afternoon, dusk, night, deep night, dawn. `dot` is the colour of the dots.
  const LIGHT = [
    {top: [245, 242, 235], low: [241, 232, 217], dot: [36, 36, 33]},
    {top: [244, 236, 221], low: [238, 221, 192], dot: [36, 36, 33]},
    {top: [240, 224, 199], low: [230, 196, 158], dot: [36, 36, 33]},
    {top: [228, 194, 160], low: [214, 160, 124], dot: [36, 30, 26]},
    {top: [38, 35, 40], low: [70, 52, 50], dot: [245, 234, 214]},
    {top: [22, 21, 25], low: [42, 35, 40], dot: [245, 234, 214]},
    {top: [246, 238, 226], low: [241, 211, 180], dot: [58, 46, 36]}
  ];
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(n) ? n : a));
  const ease = t => t * t * (3 - 2 * t);
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  // Repeatable scatter, so the page looks the same on every visit.
  const rand = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  function along(points, count) {
    const lengths = [0];
    for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const total = lengths[lengths.length - 1], out = [];
    for (let k = 0, i = 1; k < count; k++) {
      const d = total * k / Math.max(1, count - 1);
      while (i < points.length - 1 && lengths[i] < d) i++;
      const span = lengths[i] - lengths[i - 1] || 1, t = clamp((d - lengths[i - 1]) / span);
      out.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t]);
    }
    return out;
  }
  const arc = (cx, cy, rx, ry, from, to, steps = 40) => Array.from({length: steps + 1}, (_, i) => { const a = from + (to - from) * i / steps; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  const fuzz = (points, amount, seed) => points.map((p, i) => [p[0] + (rand(i + seed) - .5) * amount, p[1] + (rand(i + seed + 500) - .5) * amount]);

  // Every shape is COUNT points in a box from -1 to 1. Point 0 is always "you".
  function shapes(ampersand) {
    const P = Math.PI;
    const scatter = Array.from({length: COUNT}, (_, i) => [(rand(i) - .5) * 2.1, (rand(i + 900) - .5) * 2.1]); scatter[0] = [-.1, 0];
    const bubble = fuzz(along([[-.42, .92], [-.28, .55], ...arc(-.7, .33, .28, .22, P / 2, P, 10), ...arc(-.7, -.43, .28, .22, P, P * 1.5, 10), ...arc(.7, -.43, .28, .22, -P / 2, 0, 10), ...arc(.7, .33, .28, .22, 0, P / 2, 10), [.02, .55], [-.42, .92]], COUNT), .035, 1);
    const person = (x, n, seed) => { const head = Math.round(n * .36); return fuzz([...along(arc(x, -.34, .2, .22, 0, P * 2), head), ...along([...arc(x, .52, .4, .52, P, P * 2), [x - .4, .52]], n - head)], .025, seed); };
    const side = 96, meet = [[-.1, .1], ...person(-.58, side, 3), ...person(.58, side, 7)];
    while (meet.length < COUNT) { const t = (meet.length - side * 2) / (COUNT - side * 2); meet.push([-.3 + .6 * t, .16 - Math.sin(t * P) * .2]); }
    const tick = fuzz(along([[-.78, .06], [-.24, .6], [.82, -.62]], COUNT), .19, 11); tick[0] = [.82, -.62];
    const table = Array.from({length: COUNT}, (_, i) => { const seats = 12, s = i % seats, a = s / seats * P * 2 - P / 2, r = Math.sqrt(rand(i + 40)) * .105, b = rand(i + 77) * P * 2; return i < seats * 13 ? [Math.cos(a) * .82 + Math.cos(b) * r, Math.sin(a) * .7 + Math.sin(b) * r] : [Math.cos(i * 2.4) * .5 * Math.sqrt(rand(i)), Math.sin(i * 2.4) * .4 * Math.sqrt(rand(i))]; }); table[0] = [0, -.7];
    // One speaker in a pool of light, with rows of people in front of them.
    const stage = [[0, .02]];
    for (let i = 0; i < 150; i++) { const row = Math.floor(i / 25), t = (i % 25) / 24 - .5 + (row % 2) * .02; stage.push([t * (1.5 + row * .16), .42 + row * .115 - t * t * .3 + (rand(i) - .5) * .02]); }
    while (stage.length < COUNT) { const i = stage.length, t = rand(i + 5); stage.push(i % 3 ? [Math.cos(i * 2.4) * .36, .14 + Math.sin(i * 2.4) * .07] : [(rand(i + 300) - .5) * (.08 + t * .5), -.95 + t]); }
    const amp = ampersand && ampersand.length >= COUNT ? Array.from({length: COUNT}, (_, i) => ampersand[Math.floor(i * ampersand.length / COUNT)]) : along(arc(0, 0, .8, .8, 0, P * 2), COUNT);
    return [scatter, bubble, meet, tick, table, stage, amp];
  }
  // Faint threads between close neighbours give each shape its woven look.
  function threads(points, reach = .3) {
    const out = [];
    points.forEach((p, i) => { points.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).filter(d => d[1] > i && d[0] < reach && d[0] > .02).sort((a, b) => a[0] - b[0]).slice(0, 2).forEach(d => out.push([i, d[1]])); });
    return out;
  }
  // Where the reader is: a whole number while a scene holds, moving to the next as it leaves.
  function place(tops, view) {
    let at = 0;
    for (let i = 1; i < tops.length; i++) at += clamp((view * .8 - tops[i]) / (view * .65));
    return at;
  }
  const words = (at, i) => clamp(1 - Math.max(0, Math.abs(at - i) - .06) / .34);
  const api = {COUNT, LIGHT, shapes, threads, place, words};
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  const d = root.document, canvas = d.getElementById('homeDots'), scenes = [...d.querySelectorAll('.scene')], pen = canvas && canvas.getContext && canvas.getContext('2d');
  if (!pen || scenes.length !== LIGHT.length) return;
  const texts = scenes.map(s => s.querySelector('.scene__words')), body = d.body, button = d.getElementById('homeMotion');
  const asks = d.querySelector('.home-asks'), lines = [...asks.children], calm = root.matchMedia('(prefers-reduced-motion:reduce)');
  let paused = calm.matches, w = 0, h = 0, boxes = [], frame = 0, clock = 0, last = 0;

  function letter() {
    const c = d.createElement('canvas'), g = c.getContext('2d', {willReadFrequently: true}), out = []; c.width = c.height = 220;
    g.font = 'italic 230px Georgia,"Times New Roman",serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('&', 110, 190);
    const px = g.getImageData(0, 0, 220, 220).data;
    for (let i = 0; i < 9000 && out.length < 900; i++) { const x = Math.floor(rand(i) * 220), y = Math.floor(rand(i + 20000) * 220); if (px[(y * 220 + x) * 4 + 3] > 120) out.push([(x - 110) / 105, (y - 110) / 105]); }
    return out;
  }
  const forms = shapes(letter()), webs = forms.map((f, i) => threads(f, i === 0 ? .2 : .26));

  function measure() {
    w = root.innerWidth; h = root.innerHeight;
    const ratio = Math.min(2, root.devicePixelRatio || 1); canvas.width = w * ratio; canvas.height = h * ratio; pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    const narrow = w <= 800;
    boxes = scenes.map((s, i) => {
      const parts = [...texts[i].children].filter(e => e !== asks), first = parts[0], end = parts[parts.length - 1], base = texts[i].getBoundingClientRect().top;
      const top = first.getBoundingClientRect().top - base, bottom = end.getBoundingClientRect().bottom - base;
      if (i === 0) return narrow ? {x: w / 2, y: (Math.min(bottom, h - 90) + h) / 2 + 10, sx: w * .52, sy: Math.max(40, (h - bottom) / 2)} : {x: w * .78, y: h * .52, sx: w * .24, sy: h * .42};
      if (narrow || i === 6) { const room = Math.max(120, top - 84), r = Math.min(w * .4, room * .46, 250); return {x: w / 2, y: 80 + room / 2, sx: r, sy: r, faint: top < 190}; }
      const r = Math.min(w * .21, h * .36), left = s.classList.contains('scene--right'), inner = Math.min(1160, w - 48), edge = (w - inner) / 2;
      return {x: left ? edge + (inner - 480) / 2 : w - edge - (inner - 480) / 2, y: h * .52, sx: r, sy: r};
    });
    const b = boxes[1]; asks.style.width = b.sx * 1.5 + 'px'; asks.style.left = b.x - b.sx * .75 - texts[1].getBoundingClientRect().left + 'px'; asks.style.top = b.y - b.sy * .05 + 'px';
    ask();
  }
  function ask() { if (!frame) frame = root.requestAnimationFrame(draw); }
  function draw(now) {
    frame = 0; if (!paused) clock += Math.min(50, now - last || 16); last = now;
    const exact = place(scenes.map(s => s.getBoundingClientRect().top), h), at = paused ? Math.round(exact) : exact, i = Math.min(scenes.length - 2, Math.floor(at)), t = at - i, soft = ease(t), a = LIGHT[i], b = LIGHT[i + 1];
    const dot = mix(a.dot, b.dot, ease(clamp((t - .3) / .4))), night = at > 3.5 && at < 5.5;
    body.style.setProperty('--sky-top', 'rgb(' + mix(a.top, b.top, soft) + ')'); body.style.setProperty('--sky-low', 'rgb(' + mix(a.low, b.low, soft) + ')'); body.style.setProperty('--ink', night ? '#f5f2eb' : '#242421');
    texts.forEach((el, k) => { const o = words(at, k); el.style.opacity = o; el.style.transform = paused ? 'none' : 'translateY(' + (k === 6 && at > 5.99 ? 0 : (k - at) * 46).toFixed(1) + 'px)'; el.style.pointerEvents = o < .3 ? 'none' : ''; });
    const turn = Math.floor(clamp((h * .15 - scenes[1].getBoundingClientRect().top) / (h * .8), 0, .999) * lines.length); lines.forEach((el, k) => el.classList.toggle('is-on', k === turn));

    pen.clearRect(0, 0, w, h);
    // On very small screens the words need the room, so the picture steps back.
    pen.globalAlpha = 1 - .88 * ((boxes[i].faint ? 1 - t : 0) + (boxes[i + 1].faint ? t : 0));
    const from = forms[i], to = forms[i + 1], A = boxes[i], B = i === 5 ? {...boxes[6], y: boxes[6].y + Math.min(0, texts[6].getBoundingClientRect().top)} : boxes[i + 1], drift = n => n === 0 ? 9 : 2.2, spots = [];
    for (let n = 0; n < COUNT; n++) {
      const late = rand(n + 60) * .35, q = ease(clamp((t - late) / (1 - .35))), swing = Math.sin(q * Math.PI) * (rand(n + 31) - .5) * Math.min(w, 700) * .5;
      const x = (A.x + from[n][0] * A.sx) * (1 - q) + (B.x + to[n][0] * B.sx) * q + swing, y = (A.y + from[n][1] * A.sy) * (1 - q) + (B.y + to[n][1] * B.sy) * q + swing * .45, s = clock / 1000, m = drift(i) * (1 - q) + drift(i + 1) * q;
      spots.push([x + Math.sin(s * .7 + n) * m, y + Math.cos(s * .55 + n * 1.7) * m]);
    }
    const weave = (web, strength) => { if (strength < .02) return; pen.strokeStyle = 'rgba(' + dot + ',' + (.3 * strength).toFixed(3) + ')'; pen.lineWidth = .8; pen.beginPath(); for (const [p, q] of web) { pen.moveTo(spots[p][0], spots[p][1]); pen.lineTo(spots[q][0], spots[q][1]); } pen.stroke(); };
    weave(webs[i], clamp(1 - t * 3)); weave(webs[i + 1], clamp((t - .66) * 3));
    const pitch = clamp(1 - Math.abs(at - 5) * 2), glow = 'rgba(';
    if (pitch > 0) { const g = boxes[5], x = g.x, y = g.y - g.sy * 1.05, end = g.y + g.sy * .14, beam = pen.createLinearGradient(0, y, 0, end); beam.addColorStop(0, glow + '236,196,140,' + .08 * pitch + ')'); beam.addColorStop(1, glow + '236,196,140,' + .3 * pitch + ')'); pen.fillStyle = beam; pen.beginPath(); pen.moveTo(x - 4, y); pen.lineTo(x + 4, y); pen.lineTo(x + g.sx * .36, end); pen.ellipse(x, end, g.sx * .36, g.sy * .08, 0, 0, Math.PI); pen.lineTo(x - 4, y); pen.fill(); }
    for (let n = COUNT - 1; n > 0; n--) { const crowd = n <= 150 ? pitch * 1.7 : -pitch * .8; pen.fillStyle = glow + dot + ',' + (.45 + rand(n + 8) * .5).toFixed(2) + ')'; pen.beginPath(); pen.arc(spots[n][0], spots[n][1], Math.max(.5, 1.3 + rand(n + 4) * 1.5 + crowd), 0, 7); pen.fill(); }
    const [yx, yy] = spots[0], halo = pen.createRadialGradient(yx, yy, 0, yx, yy, 30); halo.addColorStop(0, glow + '205,128,62,.55)'); halo.addColorStop(1, glow + '205,128,62,0)'); pen.fillStyle = halo; pen.fillRect(yx - 30, yy - 30, 60, 60); pen.fillStyle = '#c9803e'; pen.beginPath(); pen.arc(yx, yy, 7, 0, 7); pen.fill();
    if (!paused && !d.hidden) ask();
  }
  function label() { button.textContent = paused ? 'Play motion' : 'Pause motion'; }
  body.classList.add('is-flowing'); button.hidden = false; label();
  button.addEventListener('click', () => { paused = !paused; label(); ask(); });
  calm.addEventListener('change', () => { paused = calm.matches; label(); ask(); });
  root.addEventListener('scroll', ask, {passive: true}); root.addEventListener('resize', measure); d.addEventListener('visibilitychange', ask);
  // Keyboard focus moves to the scene that holds the focused link, so it is never faded out.
  d.addEventListener('focusin', e => { const k = scenes.findIndex(s => s.contains(e.target)); if (k > 0 && words(place(scenes.map(s => s.getBoundingClientRect().top), h), k) < .9) root.requestAnimationFrame(() => root.scrollTo({top: scenes[k].getBoundingClientRect().top + root.scrollY + h * .2, behavior: 'instant'})); });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(measure);
  measure();
})(typeof window === 'undefined' ? {} : window);
