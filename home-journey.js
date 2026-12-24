/* Home page journey. The scroll position decides which words show and which shape the dots make.
   Presentation only: no accounts, storage, analytics or requests. */
(function (root) {
  'use strict';
  const COUNT = 140, TURN = .36, PI = Math.PI;
  const DAY = '#f5f2eb', NIGHT = '#201f1e', DAWN = '#f7eadb', DARK = '#242421', PALE = '#f0e6d6';
  // One paper colour for each scene: day for the first four, then night, then dawn.
  const PAPER = [DAY, DAY, DAY, DAY, NIGHT, NIGHT, DAWN];
  const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(n) ? n : a));
  const ease = t => t * t * (3 - 2 * t);

  // Evenly spaced points along a line, so every shape reads as one clean dotted stroke.
  function along(points, count, closed) {
    const far = [0];
    for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    const total = far[far.length - 1], out = [];
    for (let k = 0, i = 1; k < count; k++) {
      const d = total * k / Math.max(1, closed ? count : count - 1);
      while (i < points.length - 1 && far[i] < d) i++;
      const t = clamp((d - far[i - 1]) / (far[i] - far[i - 1] || 1)), a = points[i - 1], b = points[i];
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return out;
  }
  const arc = (cx, cy, rx, ry, from, to, steps = 48) => Array.from({length: steps + 1}, (_, i) => { const a = from + (to - from) * i / steps; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  const curve = (a, b, c, d) => Array.from({length: 33}, (_, i) => { const t = i / 32, u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });

  // Every shape is COUNT points in a box from -1 to 1. Point 0 is always "you", the glowing dot.
  function shapes() {
    const rest = COUNT - 1;
    // Only a few dots at first. The others wait underneath them.
    const few = [[-.85, -.5], [-.42, .62], [.1, -.82], [.52, .3], [.88, -.42], [-.7, .16], [.34, -.28], [.8, .8], [-.2, -.38]];
    const start = [[.02, .12], ...Array.from({length: rest}, (_, i) => few[Math.floor(i * few.length / rest)])];
    const bubble = along([[-.46, .86], [-.4, .5], ...arc(-.74, .28, .22, .22, PI / 2, PI, 12), ...arc(-.74, -.5, .22, .22, PI, PI * 1.5, 12), ...arc(.74, -.5, .22, .22, -PI / 2, 0, 12), ...arc(.74, .28, .22, .22, 0, PI / 2, 12), [-.1, .5], [-.46, .86]], COUNT, true);
    const person = (x, n) => [...along(arc(x, -.42, .21, .21, -PI / 2, PI * 1.5), 24, true), ...along([...arc(x, .52, .38, .56, PI, PI * 2), [x - .38, .52]], n - 24, true)];
    const meet = [[0, .1], ...person(-.52, 70), ...person(.52, 69)];
    const done = [[.42, -.3], ...along([[-.4, .04], [-.1, .32], [.42, -.3]], 32).slice(0, 31), ...along(arc(0, 0, .86, .86, -PI / 2, PI * 1.5), rest - 31, true)];
    const table = [[0, -.8], ...along(arc(0, 0, .46, .46, 0, PI * 2), rest - 81, true)];
    for (let s = 1; s < 10; s++) { const a = -PI / 2 + s * PI / 5; table.push(...along(arc(Math.cos(a) * .8, Math.sin(a) * .8, .12, .12, 0, PI * 2), 9, true)); }
    const stage = [[0, -.12], ...along(arc(0, -.04, .3, .09, 0, PI * 2), 27, true)];
    [22, 26, 30, 34].forEach((n, r) => stage.push(...along(arc(0, -.1, .56 + r * .15, .5 + r * .15, PI * .88, PI * .12), n)));
    const and = along([[.72, .84], [-.3, -.36], ...curve([-.3, -.36], [-.56, -.66], [-.36, -.96], [-.04, -.96]), ...curve([-.04, -.96], [.3, -.96], [.42, -.62], [.18, -.4]), ...curve([.18, -.4], [-.06, -.18], [-.66, -.02], [-.66, .42]), ...curve([-.66, .42], [-.66, .74], [-.4, .88], [-.12, .88]), ...curve([-.12, .88], [.34, .88], [.62, .5], [.7, .04])], COUNT).reverse();
    // Dots keep their place around the centre, so one shape opens into the next without tangling.
    const angle = p => Math.atan2(p[0], -p[1]);
    return [start, bubble, meet, done, table, stage, and].map(form => [form[0], ...form.slice(1).sort((a, b) => angle(a) - angle(b))]);
  }
  // Where the reader is: a whole number while a scene holds, moving to the next around each boundary.
  const place = (tops, view) => tops.slice(1).reduce((at, top) => at + clamp((view * TURN / 2 - top) / (view * TURN)), 0);
  // One set of words leaves just as the next arrives.
  const words = (at, i) => clamp(((at > i ? .42 : .58) - Math.abs(at - i)) / .18);
  const api = {COUNT, PAPER, shapes, place, words};
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  const d = root.document, canvas = d.getElementById('homeDots'), scenes = [...d.querySelectorAll('.scene')], pen = canvas && canvas.getContext && canvas.getContext('2d');
  if (!pen || scenes.length !== PAPER.length) return;
  const texts = scenes.map(s => s.querySelector('.scene__words')), body = d.body, button = d.getElementById('homeMotion'), forms = shapes();
  const asks = d.querySelector('.home-asks'), lines = [...asks.children], calm = root.matchMedia('(prefers-reduced-motion:reduce)');
  let paused = calm.matches, w = 0, h = 0, tall = 0, boxes = [], frame = 0, clock = 0, last = 0;
  const tops = () => scenes.map(s => s.getBoundingClientRect().top);

  function measure() {
    w = root.innerWidth; h = root.innerHeight; tall = Math.max(h, canvas.clientHeight);
    const ratio = Math.min(2, root.devicePixelRatio || 1); canvas.width = w * ratio; canvas.height = tall * ratio; pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    const narrow = w <= 800, inner = Math.min(1160, w - 48), edge = (w - inner) / 2;
    boxes = texts.map((el, i) => {
      const parts = [...el.children].filter(e => e !== asks && !e.hidden), base = el.getBoundingClientRect().top, top = parts[0].getBoundingClientRect().top - base, bottom = parts[parts.length - 1].getBoundingClientRect().bottom - base;
      if (i === 0) return narrow ? {x: w / 2, y: (bottom + h) / 2, sx: w * .42, sy: Math.max(0, (h - bottom) / 2 - 44)} : {x: edge + inner * .79, y: h * .52, sx: inner * .2, sy: h * .27};
      if (narrow || i === 6) { const room = Math.max(110, top - 92), r = Math.min(w * .38, room * .5, 230); return {x: w / 2, y: 78 + room / 2, sx: r, sy: r}; }
      const r = Math.min(inner * .2, h * .32, 260);
      return {x: scenes[i].classList.contains('scene--right') ? edge + inner * .25 : edge + inner * .75, y: h * .52, sx: r, sy: r};
    });
    const b = boxes[1], wide = b.sx * 1.5; asks.style.width = wide + 'px'; asks.style.left = b.x - wide / 2 - texts[1].getBoundingClientRect().left + 'px'; asks.style.top = b.y - b.sy * .11 + 'px';
    ask();
  }
  function ask() { if (!frame) frame = root.requestAnimationFrame(draw); }
  function draw(now) {
    frame = 0; if (!paused) clock += Math.min(50, now - last || 16); last = now;
    const at0 = tops(), exact = place(at0, h), at = paused ? Math.round(exact) : exact, i = Math.min(scenes.length - 2, Math.floor(at)), t = at - i;
    // The last scene scrolls away with the footer, and its picture goes with it.
    const lift = Math.min(0, scenes[6].getBoundingClientRect().bottom - h);
    texts.forEach((el, k) => {
      const seen = words(at, k), pin = k === 6 ? -Math.max(0, at0[6]) : 0;
      el.style.opacity = seen; el.classList.toggle('is-here', seen > .5);
      el.style.transform = 'translateY(' + (pin + (paused ? 0 : clamp(k - at, -1, 1) * 40)).toFixed(1) + 'px)';
    });
    const turn = Math.floor(clock / 3200) % lines.length; lines.forEach((el, k) => el.classList.toggle('is-on', k === turn));

    const A = boxes[i], B = boxes[i + 1], from = forms[i], to = forms[i + 1], s = clock / 1000, spots = [];
    for (let n = 0; n < COUNT; n++) {
      const late = n ? (n / COUNT) * .16 : 0, q = ease(clamp((t - .06 - late) / .7)), float = i === 0 ? (1 - q) * 5 : 0, mate = from[n][0] * 7;
      spots.push([(A.x + from[n][0] * A.sx) * (1 - q) + (B.x + to[n][0] * B.sx) * q + Math.sin(s * .6 + mate * 2) * float, (A.y + from[n][1] * A.sy) * (1 - q) + (B.y + to[n][1] * B.sy) * q + Math.cos(s * .5 + mate) * float + (i === 5 ? lift * q : 0)]);
    }
    const [x, y] = spots[0], changes = PAPER[i] !== PAPER[i + 1], reach = changes ? Math.pow(clamp((t - .26) / .36), 1.6) * Math.hypot(Math.max(x, w - x), Math.max(y, tall - y)) * 1.02 : 0;
    // Night, and later dawn, opens out from the glowing dot in one clean sweep.
    pen.fillStyle = PAPER[i]; pen.fillRect(0, 0, w, tall);
    if (reach > 0) { pen.fillStyle = PAPER[i + 1]; pen.beginPath(); pen.arc(x, y, reach, 0, PI * 2); pen.fill(); }
    const over = changes && reach > Math.hypot(w * .3, y), paper = PAPER[over ? i + 1 : i];
    body.style.setProperty('--paper', paper); body.style.setProperty('--ink', paper === NIGHT ? '#f5f2eb' : DARK);

    const show = clamp(1 - Math.abs(at - 5) * 2.6);
    if (show > 0) { const g = boxes[5], top = g.y - g.sy, end = g.y - g.sy * .04, beam = pen.createLinearGradient(0, top, 0, end); beam.addColorStop(0, 'rgba(236,196,140,0)'); beam.addColorStop(1, 'rgba(236,196,140,' + .26 * show + ')'); pen.fillStyle = beam; pen.beginPath(); pen.moveTo(g.x, top); pen.lineTo(g.x + g.sx * .3, end); pen.ellipse(g.x, end, g.sx * .3, g.sy * .09, 0, 0, PI); pen.fill(); }
    const size = clamp(Math.min(A.sx, B.sx) / 78, 1.7, 2.6);
    for (let n = COUNT - 1; n > 0; n--) { const [px, py] = spots[n], ground = changes && Math.hypot(px - x, py - y) < reach ? PAPER[i + 1] : PAPER[i]; pen.fillStyle = ground === NIGHT ? PALE : DARK; pen.beginPath(); pen.arc(px, py, size, 0, PI * 2); pen.fill(); }
    const beat = 26 + Math.sin(s * 1.6) * 4, halo = pen.createRadialGradient(x, y, 0, x, y, beat); halo.addColorStop(0, 'rgba(205,128,62,.5)'); halo.addColorStop(1, 'rgba(205,128,62,0)'); pen.fillStyle = halo; pen.fillRect(x - beat, y - beat, beat * 2, beat * 2);
    pen.fillStyle = '#c9803e'; pen.beginPath(); pen.arc(x, y, 7.5, 0, PI * 2); pen.fill();
    if (!paused && !d.hidden) ask();
  }
  function label() { button.setAttribute('aria-pressed', String(paused)); button.title = paused ? 'Play motion' : 'Pause motion'; }
  body.classList.add('is-flowing'); button.hidden = false; label();
  button.addEventListener('click', () => { paused = !paused; label(); ask(); });
  calm.addEventListener('change', () => { paused = calm.matches; label(); ask(); });
  root.addEventListener('scroll', ask, {passive: true}); root.addEventListener('resize', measure); root.addEventListener('load', measure); d.addEventListener('visibilitychange', ask);
  // Keyboard focus moves to the scene that holds the focused link, so it is never faded out.
  d.addEventListener('focusin', e => { const k = scenes.findIndex(s => s.contains(e.target)); if (k >= 0 && words(place(tops(), h), k) < .9) root.requestAnimationFrame(() => root.scrollTo({top: k ? scenes[k].getBoundingClientRect().top + root.scrollY + h * .2 : 0, behavior: 'instant'})); });
  measure();
})(typeof window === 'undefined' ? {} : window);
