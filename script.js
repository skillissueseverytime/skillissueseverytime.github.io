const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Each question lists the resume chunks that answer it, in citation order.
const questions = [
  { hits: ['law-app', 'law-pipeline', 'zyvox-rag'], answer: $('.answer').textContent },
  { hits: ['chat-socket', 'chat-api', 'zyvox-backend'], answer: 'Yes. AnonChat runs on FastAPI and WebSockets with matchmaking [1], plus REST APIs for moderation [2]. At Zyvox, the appointment backend joined speech-to-text, LLM routing and PostgreSQL [3].' },
  { hits: ['leetcode', 'codechef', 'codeforces'], answer: '500+ LeetCode problems solved [1], global rank 882 among 18,000+ in a CodeChef contest [2], and Pupil at peak on Codeforces [3].' },
];
console.assert(questions.every(q => q.hits.every(id => document.getElementById(id))), 'A question cites a missing chunk');

const search = $('.search'), stage = $('.stage'), sheet = $('.sheet');
const chunks = $$('.chunk'), steps = $$('.step'), labels = $$('.groups span'), buttons = $$('.questions button');
const canPin = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 640px)');
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const mix = (a, b, t) => a + (b - a) * t;
const tilt = i => ((i * 37) % 7 - 3) * 0.6; // fixed, uneven angles in degrees

let selected = 0, frames = [], current = [], running = false, last = 0;

function showHits(on) {
  const { hits } = questions[selected];
  for (const c of chunks) {
    const n = hits.indexOf(c.id);
    c.classList.toggle('hit', on && n >= 0);
    if (n >= 0) c.dataset.cite = `[${n + 1}]`;
  }
}

// Work out where every chunk sits at each step, relative to its place in the sheet.
function layout() {
  const W = stage.clientWidth, H = stage.clientHeight, wide = innerWidth >= 900;
  const area = step => {
    const x0 = wide ? W * 0.49 : 16, x1 = wide ? W * 0.96 : W - 16, y0 = wide ? 80 : steps[step].offsetTop + steps[step].offsetHeight + 24, y1 = H - 24;
    return { w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, x0, y0 };
  };
  const cw = sheet.offsetWidth, sh = sheet.offsetHeight, n = chunks.length;
  const left = sheet.offsetLeft, top = wide ? sheet.offsetTop - sh / 2 : sheet.offsetTop;
  const homes = chunks.map(c => ({ x: left + cw / 2, y: top + c.offsetTop + c.offsetHeight / 2, h: c.offsetHeight }));
  const at = (i, x, y, r, s, o = 1) => ({ x: x - homes[i].x, y: y - homes[i].y, r, s, o });

  const home = homes.map((_, i) => at(i, homes[i].x, homes[i].y, 0, 1));

  const a1 = area(1), gap = 8, s1 = Math.min(1, (a1.h - gap * (n - 1)) / sh);
  const cut = homes.map((p, i) => at(i, a1.cx + (i % 2 ? 1 : -1) * a1.w * 0.03,
    a1.cy + (p.y - top - sh / 2) * s1 + (i - (n - 1) / 2) * gap, tilt(i) * 0.5, s1));

  const s2 = Math.min(0.8, a1.w * 0.46 / cw), grouped = [];
  for (let g = 0; g < 4; g++) {
    const cx = a1.x0 + a1.w * (g % 2 ? 0.76 : 0.24);
    let y = a1.y0 + a1.h * (g > 1 ? 0.55 : 0.1);
    labels[g].style.transform = `translate(${cx - cw * s2 / 2}px, ${y}px)`;
    y += 36;
    chunks.forEach((c, i) => {
      if (+c.dataset.group !== g) return;
      const h = homes[i].h * s2;
      grouped[i] = at(i, cx + tilt(i + 3) * 3, y + h / 2, tilt(i), s2);
      y += h + 6;
    });
  }

  const { hits } = questions[selected], ids = hits.map(id => chunks.findIndex(c => c.id === id));
  const a3 = area(3), space = wide ? 24 : 8;
  const total = ids.reduce((sum, i) => sum + homes[i].h, 0);
  const s3 = Math.min(1.25, a3.w * 0.92 / cw, (a3.h - space * 2) / total);
  const found = grouped.map((g, i) => ({ ...g, x: g.x + (homes[i].x + g.x - a1.cx) * 0.1, o: wide ? 0.16 : 0 }));
  let y = a3.cy - (total * s3 + space * 2) / 2;
  for (const i of ids) {
    const h = homes[i].h * s3;
    found[i] = at(i, a3.cx + (wide ? 12 : 0), y + h / 2, 0, s3);
    y += h + space;
  }
  frames = [home, cut, grouped, found];
}

// Scroll position as a step number, resting on each step before moving on.
function position() {
  const p = clamp(-search.getBoundingClientRect().top / (search.offsetHeight - stage.offsetHeight));
  const raw = Math.min(p * 3.5, 3), k = Math.min(Math.floor(raw), 2);
  return k + clamp((raw - k - 0.15) / 0.6);
}

function tick(now) {
  const pos = position(), k = Math.min(Math.floor(pos), 2), f = pos - k;
  const ease = 1 - Math.exp(-(now - last) / 90);
  last = now;
  const step = Math.round(pos);
  steps.forEach((s, i) => s.classList.toggle('on', i === step));
  $('.groups').classList.toggle('on', pos > 1.8 && pos < 2.2);
  $('.hint').classList.toggle('off', pos > 0.05);
  showHits(pos > 2.6);

  let moving = false;
  chunks.forEach((c, i) => {
    let t = clamp(f * 1.35 - i / chunks.length * 0.35);
    t = t * t * (3 - 2 * t);
    const a = frames[k][i], b = frames[k + 1][i], v = current[i];
    for (const key in a) {
      const target = mix(a[key], b[key], t), d = target - v[key];
      if (Math.abs(d) > 0.002) moving = true;
      v[key] = Math.abs(d) > 0.002 ? v[key] + d * ease : target;
    }
    c.style.transform = `translate(${v.x}px, ${v.y}px) rotate(${v.r}deg) scale(${v.s})`;
    c.style.opacity = v.o;
    c.style.zIndex = c.classList.contains('hit') ? 1 : 0;
  });
  running = moving;
  if (moving) requestAnimationFrame(tick);
}

function wake() {
  if (running || !search.classList.contains('pinned')) return;
  running = true;
  last = performance.now() - 16;
  requestAnimationFrame(tick);
}

function setup() {
  search.classList.toggle('pinned', canPin.matches);
  if (canPin.matches) {
    layout();
    if (!current.length) current = frames[0].map(v => ({ ...v }));
    wake();
  } else {
    current = [];
    chunks.forEach(c => c.removeAttribute('style'));
    showHits(true);
  }
}

buttons.forEach((b, i) => b.addEventListener('click', () => {
  selected = i;
  buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
  $('.answer').textContent = questions[i].answer;
  setup();
}));

addEventListener('scroll', wake, { passive: true });
addEventListener('resize', setup);
canPin.addEventListener('change', setup);
document.fonts.ready.then(setup);
setup();

// AnonChat demo: a message sent in one pane shows up in both.
const panes = $$('.pane');
panes.forEach(pane => $('form', pane).addEventListener('submit', e => {
  e.preventDefault();
  const input = $('input', pane), text = input.value.trim();
  if (!text) return;
  for (const p of panes) {
    const li = document.createElement('li');
    li.textContent = text;
    li.classList.toggle('mine', p === pane);
    $('ol', p).append(li);
  }
  input.value = '';
}));
