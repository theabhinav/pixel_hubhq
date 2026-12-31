// Monsoon Window v2 — Photorealistic Dual-Photo Optical WebGL2 Shader
// Pixel-aligned DSLR dusk & midnight twins + real condensation blur,
// silky stick-slip raindrop refraction warping the actual photograph,
// exact mug/handle/frame foreground cutout, live sheet lightning illuminating
// the real storm clouds, twinkling fairy lights, curling chai steam,
// and finger-drawn "for you ♡" wiped into the misted glass.

export const VERT_SRC = `#version 300 es
precision highp float;
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uNight;      // 0 dusk photo -> 1 midnight photo
uniform float uMist;       // base condensation fog strength
uniform float uRain;       // raindrop density/activity 0..1
uniform float uFlash;      // lightning envelope 0..1
uniform float uFlashX;     // horizontal origin of sheet lightning in UV space
uniform float uWrite;      // 0..1 left-to-right wipe progress for "for you ♡"
uniform vec2 uMouse;
uniform sampler2D uDuskTex;
uniform sampler2D uNightTex;
uniform sampler2D uWriteTex;

float sm(float a, float b, float x) {
  float d = b - a;
  float t = abs(d) < 1e-6 ? step(a, x) : clamp((x - a) / d, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash13(float p) {
  vec3 p3 = fract(vec3(p) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xxy + p3.yzz) * p3.zyx);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float s = 0.0, amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    s += amp * vnoise(p);
    p = rot * p * 2.03 + vec2(11.3, 5.7);
    amp *= 0.5;
  }
  return s;
}

float saw(float b, float t) {
  return sm(0.0, b, t) * sm(1.0, b, t);
}

// Sample the blended dusk/midnight photograph (canvas flipped vertically for HTML image origin)
vec3 samplePhoto(vec2 uv) {
  vec2 c = clamp(uv, 0.0, 1.0);
  vec2 tUv = vec2(c.x, 1.0 - c.y);
  vec3 d = texture(uDuskTex, tUv).rgb;
  vec3 n = texture(uNightTex, tUv).rgb;
  return mix(d, n, uNight);
}

// Real frosted condensation blur (12-tap Poisson-ish disc sampling on the actual photo)
vec3 sampleBlurredPhoto(vec2 uv, float radius) {
  vec2 asp = vec2(1.0, uRes.x / uRes.y);
  vec3 acc = samplePhoto(uv) * 0.16;
  const vec2 K[12] = vec2[](
    vec2( 1.00,  0.00), vec2(-1.00,  0.00),
    vec2( 0.00,  1.00), vec2( 0.00, -1.00),
    vec2( 0.71,  0.71), vec2(-0.71,  0.71),
    vec2( 0.71, -0.71), vec2(-0.71, -0.71),
    vec2( 0.38,  0.19), vec2(-0.38,  0.19),
    vec2( 0.19, -0.38), vec2(-0.19, -0.38)
  );
  for (int i = 0; i < 12; i++) {
    float w = i < 8 ? 0.065 : 0.08;
    float r = i < 8 ? radius : radius * 0.55;
    acc += samplePhoto(uv + K[i] * asp * r) * w;
  }
  return acc;
}

// Exact window glass pane mask with ceramic mug + upper handle loop subtracted
float getGlassMask(vec2 uv) {
  // Inner glass rectangle measured from dusk_grid.jpg (UV y=0 bottom, y=1 top)
  float gx = sm(0.091, 0.097, uv.x) * sm(0.903, 0.897, uv.x);
  float gy = sm(0.143, 0.149, uv.y) * sm(0.946, 0.940, uv.y);
  float pane = gx * gy;

  // Exclude ceramic mug body protruding above bottom glass bevel
  float bodyX = sm(0.596, 0.602, uv.x) * sm(0.761, 0.755, uv.x);
  // Elliptical top rim centered (0.679, 0.201)
  float rimDx = (uv.x - 0.679) / 0.081;
  float rimY = 0.201 + 0.0155 * sqrt(max(0.0, 1.0 - rimDx * rimDx));
  float bodyY = sm(rimY + 0.005, rimY - 0.002, uv.y);
  float mugBody = bodyX * bodyY;

  // Exclude mug handle arc protruding above glass bevel (leaving inner hole open to glass!)
  vec2 hp = (uv - vec2(0.764, 0.148)) / vec2(0.069, 0.049);
  float hOuter = sm(1.06, 0.96, length(hp));
  vec2 hi = (uv - vec2(0.762, 0.146)) / vec2(0.039, 0.027);
  float hInner = sm(0.92, 1.04, length(hi));
  float mugHandle = hOuter * hInner * step(0.752, uv.x);

  float mugMask = clamp(max(mugBody, mugHandle), 0.0, 1.0);
  return pane * (1.0 - mugMask);
}

// ---------- Silky stick-slip raindrops ----------
vec2 dropLayer(vec2 uv, float t) {
  vec2 uv0 = uv;
  uv.y += t * 0.62;
  vec2 a = vec2(6.0, 1.0);
  vec2 grid = a * 2.05;
  vec2 id = floor(uv * grid);

  uv.y += hash21(vec2(id.x, 11.7));
  id = floor(uv * grid);
  vec3 n = hash13(id.x * 35.2 + id.y * 2376.1);

  vec2 st = fract(uv * grid) - vec2(0.5, 0.0);
  float x = n.x - 0.5;
  float y = uv0.y * 18.0;
  float wiggle = sin(y + sin(y));
  x += wiggle * (0.45 - abs(x)) * (n.z - 0.5);
  x *= 0.72;

  float ti = fract(t + n.z);
  y = (saw(0.84, ti) - 0.5) * 0.88 + 0.5;
  vec2 p = vec2(x, y);

  float d = length((st - p) * a.yx);
  float mainDrop = sm(0.35, 0.02, d);

  float r = sqrt(sm(1.0, y, st.y));
  float cd = abs(st.x - x);
  float trail = sm(0.19 * r, 0.10 * r * r, cd);
  float trailFront = sm(-0.02, 0.02, st.y - y);
  trail *= trailFront * r * r;

  float y2 = fract(uv0.y * 10.0) + (st.y - 0.5);
  float dd = length((st - vec2(x, y2)) * vec2(1.0, 1.18));
  float droplets = sm(0.19 * r, 0.02, dd) * 0.70;
  return vec2(mainDrop + droplets * r * trailFront, trail);
}

float staticDrops(vec2 uv, float t) {
  uv *= 38.0;
  vec2 id = floor(uv);
  uv = fract(uv) - 0.5;
  vec3 n = hash13(id.x * 107.45 + id.y * 3543.654);
  vec2 p = (n.xy - 0.5) * 0.70;
  float d = length(uv - p);
  float fade = saw(0.03, fract(t + n.z));
  return sm(0.28, 0.03, d) * fract(n.z * 10.0) * fade;
}

vec2 drops(vec2 uv, float t, float l0, float l1, float l2) {
  float s = staticDrops(uv, t) * l0;
  vec2 m1 = dropLayer(uv, t) * l1;
  vec2 m2 = dropLayer(uv * 1.65 + vec2(3.1, 1.7), t * 1.07) * l2;
  float c = sm(0.25, 0.96, s + m1.x + m2.x);
  return vec2(c, max(m1.y * l1, m2.y * l2));
}

void main() {
  // Subtle organic camera push-in around center (keeps mug & spoon completely inside frame)
  float zoom = mix(1.00, 1.045, sm(0.0, 19.5, uTime));
  vec2 drift = vec2(sin(uTime * 0.22) * 0.004, cos(uTime * 0.17) * 0.003) + uMouse * 0.008;
  vec2 uv = (vUv - vec2(0.50, 0.44)) / zoom + vec2(0.50, 0.44) + drift;
  uv = clamp(uv, 0.0, 1.0);

  vec3 basePhoto = samplePhoto(uv);
  float glassMask = getGlassMask(uv);

  vec3 col = basePhoto;

  // ---------- Glass effects (strictly inside window pane & behind ceramic mug) ----------
  if (glassMask > 0.002) {
    // Aspect-corrected coordinates for undistorted round raindrops
    vec2 gP = (uv - vec2(0.5, 0.5)) * vec2(uRes.x / uRes.y, 1.0);
    float rt = uTime * 0.34;
    float l0 = sm(0.08, 0.72, uRain) * 0.80;
    float l1 = sm(0.18, 0.90, uRain) * 0.95;
    float l2 = sm(0.36, 1.00, uRain) * 0.90;

    vec2 c = drops(gP * 1.08 + vec2(0.12, 0.0), rt, l0, l1, l2);
    vec2 e = vec2(0.0024, 0.0);
    float cx = drops((gP + e) * 1.08 + vec2(0.12, 0.0), rt, l0, l1, l2).x;
    float cy = drops((gP + e.yx) * 1.08 + vec2(0.12, 0.0), rt, l0, l1, l2).x;
    vec2 n = clamp(vec2(cx - c.x, cy - c.x), vec2(-0.35), vec2(0.35));

    // Condensation mist mask across glass (subtle organic breath of fog)
    float mistTex = fbm(gP * 5.2 + vec2(0.4, gP.y * 1.8));
    float mistMask = uMist * (0.62 + 0.38 * mistTex);
    // Trail & main drop wipe clear sharp streaks straight through the condensation!
    float trailClear = clamp(c.y * 1.18 + c.x * 1.35, 0.0, 1.0);

    // Finger-drawn "for you ♡" wipe mask on the upper stormy sky
    vec2 wUv = vec2((uv.x - 0.14) / 0.72, (uv.y - 0.56) / 0.25);
    float writeMask = 0.0;
    float tipSpark = 0.0;
    if (wUv.x > 0.0 && wUv.x < 1.0 && wUv.y > 0.0 && wUv.y < 1.0 && uWrite > 0.001) {
      float raw = texture(uWriteTex, vec2(wUv.x, 1.0 - wUv.y)).a;
      float edgeX = uWrite * 1.08 - 0.04;
      float sweep = sm(edgeX + 0.042, edgeX - 0.022, wUv.x);
      writeMask = raw * sweep;
      float sparkX = abs(wUv.x - edgeX);
      tipSpark = sm(0.042, 0.0, sparkX) * raw * sm(0.0, 0.06, uWrite) * sm(1.0, 0.90, uWrite);
    }

    float clearMask = clamp(max(trailClear, writeMask), 0.0, 1.0);
    float blurAmt = mistMask * (1.0 - clearMask);

    // Optical refraction: bend the ACTUAL dusk/night photograph inside every droplet!
    vec2 refrUv = clamp(uv - n * 0.048, 0.002, 0.998);
    vec3 sharpPhoto = samplePhoto(refrUv);
    vec3 mistyPhoto = sampleBlurredPhoto(uv, 0.0095);

    // Blend sharp refracted photo (inside drops/trails) with softly condensed photo
    vec3 glassCol = mix(sharpPhoto, mistyPhoto, sm(0.04, 0.72, blurAmt));

    // Delicate cool-mist breath tint (very subtle so real city lights stay lush & vivid!)
    vec3 fogTint = mix(vec3(0.18, 0.22, 0.28), vec3(0.06, 0.10, 0.17), uNight);
    glassCol = mix(glassCol, fogTint, blurAmt * 0.14);

    // Fine wind-blown exterior rain streaks behind the glass pane
    float extRain = 0.0;
    for (int l = 0; l < 3; l++) {
      float fl = float(l);
      float sc = 36.0 + fl * 26.0;
      float sp = 3.6 + fl * 2.2;
      vec2 rp = vec2(gP.x + gP.y * (0.14 + fl * 0.015), gP.y) * vec2(sc * 1.1, sc * 0.15);
      rp.y += uTime * sp;
      vec2 rid = floor(rp);
      vec2 rf = fract(rp);
      float rn = hash12(rid + fl * 41.3);
      float keep = step(0.86 - uRain * 0.15, rn);
      float sx = sm(0.028 + blurAmt * 0.05, 0.0, abs(rf.x - 0.5 + (rn - 0.5) * 0.32));
      float sy = sm(0.0, 0.45, rf.y) * sm(1.0, 0.72, rf.y);
      extRain += keep * sx * sy * (0.09 - fl * 0.02);
    }
    vec3 streakTint = mix(vec3(0.68, 0.76, 0.90), vec3(0.88, 0.74, 0.56), sm(0.50, 0.18, uv.y));
    streakTint += vec3(0.75, 0.88, 1.0) * uFlash * 3.2;
    glassCol += streakTint * extRain * (0.75 + 0.35 * clearMask);

    // Sheet lightning illuminating the actual storm clouds in the upper photo!
    if (uFlash > 0.002) {
      float skyMask = sm(0.45, 0.65, uv.y);
      float cloudLuma = dot(basePhoto, vec3(0.299, 0.587, 0.114));
      float lDist = length(vec2((uv.x - uFlashX) * 1.35, (uv.y - 0.78) * 1.15));
      float sheet = exp(-lDist * 2.5) * (0.35 + 1.8 * cloudLuma) * skyMask;
      // Subtle distant forked bolt hidden behind billowing monsoon cloud edge
      float bx = uFlashX + (fbm(vec2(uv.y * 12.0, 3.7)) - 0.5) * 0.08 + (uv.y - 0.72) * 0.09;
      float bolt = exp(-abs(uv.x - bx) / 0.0038) * sm(0.50, 0.64, uv.y) * sm(0.95, 0.76, uv.y) * (0.55 + 0.45 * (1.0 - blurAmt));
      glassCol += vec3(0.45, 0.62, 1.0) * sheet * uFlash * 0.95;
      glassCol += vec3(0.88, 0.94, 1.0) * bolt * uFlash * 0.85;
      // Soft atmospheric bounce across lower wet skyline
      glassCol += vec3(0.18, 0.28, 0.46) * uFlash * (1.0 - skyMask) * 0.26;
    }

    // Optical raindrop lighting: meniscus rim + warm lamp glint + cool lightning glint
    float dropEdge = length(n);
    float hasDrop = sm(0.08, 0.58, c.x);
    glassCol *= 1.0 - sm(0.025, 0.24, dropEdge) * 0.20;
    vec3 dNorm = normalize(vec3(-n * 8.0, 1.0));
    float specWarm = pow(max(dot(dNorm, normalize(vec3(0.44, 0.44, 0.78))), 0.0), 20.0);
    float specCool = pow(max(dot(dNorm, normalize(vec3(-0.55, 0.68, 0.46))), 0.0), 26.0);
    glassCol += vec3(1.0, 0.78, 0.44) * specWarm * hasDrop * 0.74;
    glassCol += vec3(0.74, 0.88, 1.0) * (0.34 + 1.55 * uFlash) * specCool * hasDrop;

    // Warm glowing finger-drawn "for you ♡" wiped into the misted window glass
    if (writeMask > 0.004 || tipSpark > 0.004) {
      vec3 warmMist = vec3(1.0, 0.88, 0.70);
      vec3 brightCore = vec3(1.0, 0.96, 0.88);
      glassCol += warmMist * writeMask * 0.34 + brightCore * writeMask * 0.58;
      // Delicate shimmering micro-dew edge
      float dew = vnoise(vec2(wUv.x * 88.0, wUv.y * 14.0 + uTime * 0.45));
      glassCol += vec3(1.0, 0.88, 0.68) * writeMask * sm(0.76, 0.94, dew) * 0.18;
      glassCol += vec3(1.0, 0.84, 0.54) * tipSpark * 0.95;
    }

    col = mix(col, glassCol, glassMask);
  }

  // ---------- Subtle live lightning rim reflection on interior wood/cup during strike ----------
  if (uFlash > 0.002) {
    float leftEdge = sm(0.72, 0.58, uv.x) * (1.0 - glassMask);
    float sillTop = sm(0.11, 0.15, uv.y) * sm(0.20, 0.15, uv.y);
    col += vec3(0.32, 0.48, 0.82) * uFlash * (leftEdge * 0.06 + sillTop * 0.16);
  }

  // ---------- Subtle living twinkle on the actual fairy-light bulbs ----------
  const vec2 BULBS[10] = vec2[](
    vec2(0.182, 0.978), vec2(0.310, 0.958), vec2(0.410, 0.988),
    vec2(0.648, 0.990), vec2(0.728, 0.930), vec2(0.842, 0.900),
    vec2(0.950, 0.922), vec2(0.020, 0.940), vec2(0.040, 0.860),
    vec2(0.036, 0.768)
  );
  vec2 asp = vec2(uRes.x / uRes.y, 1.0);
  for (int i = 0; i < 10; i++) {
    float tw = 0.75 + 0.25 * sin(uTime * (2.2 + float(i) * 0.31) + float(i) * 1.9);
    float bd = length((uv - BULBS[i]) * asp);
    col += vec3(1.0, 0.72, 0.32) * exp(-bd * 55.0) * 0.28 * tw;
  }

  // ---------- Delicate realistic curling steam rising right out of the real chai mug ----------
  float steam = 0.0;
  float sy = uv.y - 0.204; // exact tea rim height measured from dusk_grid.jpg
  if (sy > -0.004 && sy < 0.29) {
    float su = clamp(sy / 0.29, 0.0, 1.0);
    for (int s = 0; s < 3; s++) {
      float fs = float(s);
      float sway = sin(sy * 26.0 - uTime * (1.75 + fs * 0.38) + fs * 2.2) * (0.009 + su * 0.028)
                 + (fs - 1.0) * (0.015 + su * 0.020);
      float sx = (uv.x - 0.679) - sway;
      float w = 0.015 + su * 0.052;
      float n1 = fbm(vec2(sx * 24.0 + fs * 3.1, sy * 14.0 - uTime * 1.05));
      float wisp = exp(-(sx * sx) / (w * w))
                 * sm(0.0, 0.14, su) * sm(1.0, 0.18, su)
                 * sm(0.28, 0.82, n1);
      steam += wisp * 0.26;
    }
    vec3 steamCol = mix(vec3(0.96, 0.90, 0.82), vec3(0.76, 0.86, 1.0), uFlash * 0.65);
    col += steamCol * steam;
  }

  // ---------- Gentle cinematic edge vignette + tiny cozy warm breathing on sill ----------
  float lampBreathe = 0.96 + 0.04 * sin(uTime * 1.4);
  float sillGlow = exp(-length((uv - vec2(0.88, 0.12)) * asp) * 2.4) * 0.045 * lampBreathe;
  col += vec3(1.0, 0.62, 0.24) * sillGlow;

  float vig = 1.0 - sm(0.48, 0.92, length((vUv - vec2(0.5, 0.5)) * vec2(1.05, 0.98)));
  col *= mix(0.84, 1.0, vig);

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
