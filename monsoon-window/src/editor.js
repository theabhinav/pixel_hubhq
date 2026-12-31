// Live typing code editor synced with the 20s Monsoon Window reel timeline.

export const DUR = 20;

const SNIPS = [
  {
    file: 'window.glsl',
    t0: 0.2,
    t1: 4.3,
    code: `// dual-photo monsoon dusk -> midnight blend
vec3 dusk  = texture(uDuskTex, uv).rgb;
vec3 night = texture(uNightTex, uv).rgb;
vec3 photo = mix(dusk, night, uNight);
// keep mug, handle & sill dry inside room
float glass = paneMask * (1.0 - mugMask);
vec3 col = mix(photo, glassPass, glass);`,
  },
  {
    file: 'rain.glsl',
    t0: 4.5,
    t1: 8.0,
    code: `// stick-slip raindrop refraction on real glass
float wiggle = sin(y + sin(y)) * 0.72;
vec2 n = normal(drops(uv, uTime));
// warp actual city photo inside every drop
vec3 sharp = samplePhoto(uv - n * 0.048);
float clear = max(trail, mainDrop);
col = mix(sharp, mistyPhoto, 1.0 - clear);`,
  },
  {
    file: 'bokeh.glsl',
    t0: 8.2,
    t1: 11.6,
    code: `// 12-tap condensation blur + warm bulb twinkle
vec3 mist = sampleBlurredPhoto(uv, 0.0095);
for (int i = 0; i < 10; i++) {
  float tw = 0.75 + 0.25 * sin(t * 2.2 + i);
  col += amber * exp(-dist(uv, bulb[i])) * tw;
}`,
  },
  {
    file: 'lightning.js',
    t0: 11.8,
    t1: 14.6,
    code: `// double sheet lightning inside storm clouds
const flash =
  pulse(t, 12.25, 0.14) * 1.0 +
  pulse(t, 12.68, 0.18) * 0.78 +
  pulse(t, 14.15, 0.25) * 0.36;
sky += vec3(0.56, 0.72, 1.0) * cloud * flash;
dropletRim *= 1.0 + flash * 1.45;`,
  },
  {
    file: 'chai.js',
    t0: 14.8,
    t1: 18.0,
    code: `// warm chai steam & finger-drawn glass note
const mask = drawScript("for you", "Great Vibes");
const wipe = smoothstep(edge + 0.04, edge - 0.02, x);
// clear the fogged glass along each stroke
col += warmBacklight * mask * wipe;
steam += curlWisp(cupRim, t) * lampGlow;`,
  },
  {
    file: 'for-her.js',
    t0: 18.2,
    t1: 19.5,
    code: `window.rain = "endless";
chai.stillWarm = true;

// comment RAIN for the full code`,
  },
];

const KW = /^(const|let|for|int|float|vec2|vec3|vec4|if|else|return|true)$/;

function tokens(src) {
  const out = [];
  let i = 0;
  while (i < src.length) {
    const r = src.slice(i);
    let m;
    if ((m = r.match(/^\/\/[^\n]*/))) out.push(['c', m[0]]);
    else if ((m = r.match(/^"[^"\n]*"/))) out.push(['s', m[0]]);
    else if ((m = r.match(/^\d+(\.\d+)?/))) out.push(['nu', m[0]]);
    else if ((m = r.match(/^[A-Za-z_][A-Za-z0-9_]*/))) {
      out.push([KW.test(m[0]) ? 'k' : src[i + m[0].length] === '(' ? 'f' : '', m[0]]);
    } else if ((m = r.match(/^[{}()\[\];,.=+\-*\/<>]/))) out.push(['p', m[0]]);
    else out.push(['', r[0]]);
    i += out[out.length - 1][1].length;
  }
  return out;
}

SNIPS.forEach((s) => {
  s.tok = tokens(s.code);
  s.chars = [...s.code].length;
});

const esc = (x) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const sm = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function updateEditor(t) {
  const codeEl = document.getElementById('ed-code');
  if (!codeEl) return;
  let k = 0;
  for (let i = 0; i < SNIPS.length; i++) if (t >= SNIPS[i].t0) k = i;
  const S = SNIPS[k];
  document.getElementById('ed-tabs').innerHTML = SNIPS.slice(Math.max(0, k - 3), k + 1)
    .map((s) => `<div class="${s === S ? 'on' : 'done'}">${s.file}</div>`)
    .join('');

  const n = Math.floor(S.chars * Math.min(1, Math.max(0, (t - S.t0) / (S.t1 - S.t0))));
  let left = n;
  let html = '';
  for (const [cls, val] of S.tok) {
    if (left <= 0) break;
    const arr = [...val];
    const part = arr.slice(0, left).join('');
    left -= arr.length;
    html += cls ? `<span class="${cls}">${esc(part)}</span>` : esc(part);
  }
  const blink = n < S.chars || Math.floor(t * 2.4) % 2 === 0 ? '<span class="cur"></span>' : '';
  const lines = (html + blink).split('\n');
  const VIS = 9;
  const first = Math.max(0, lines.length - VIS);
  codeEl.innerHTML = lines
    .slice(first)
    .map((l, i) => `<div class="ln"><span class="n">${first + i + 1}</span><span>${l}</span></div>`)
    .join('');
  document.getElementById('ed-stf').textContent = S.file.endsWith('.glsl') ? 'GLSL' : 'JavaScript';
  document.getElementById('ed-stl').textContent = `Ln ${lines.length}, Col ${lines[lines.length - 1].replace(/<[^>]+>/g, '').length + 1}`;
}

export function updateOverlay(t) {
  updateEditor(t);
  const clock = document.getElementById('r-clock');
  const title = document.getElementById('r-title');
  const shade = document.getElementById('r-shade');
  if (!clock) return;

  // 18:10 -> 21:55
  const mins = 18 * 60 + 10 + Math.round(sm(0, DUR, t) * 225);
  clock.textContent = `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}  ${t < 11.5 ? '☁' : '☾'}`;
  clock.style.opacity = String(sm(4.8, 5.8, t) * 0.9 * (1 - sm(15.2, 16.2, t)));

  const titleOp = sm(0.05, 0.45, t) * (1 - sm(4.4, 5.2, t));
  title.style.opacity = String(titleOp);
  shade.style.opacity = String(titleOp);
}
