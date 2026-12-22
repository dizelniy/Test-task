import { MAX_RINGS } from "./sea";

/** Каждая вершина знает линию прибоя напротив себя, между вершинами её сглаживает видеокарта. */
export const VERTEX = `
attribute vec4 point;
uniform vec2 screen;
varying vec2 at;
varying vec2 shore;
void main() {
  at = point.xy;
  shore = point.zw;
  gl_Position = vec4(point.x / screen.x * 2. - 1., 1. - point.y / screen.y * 2., 0., 1.);
}`;

export const FRAGMENT = `
precision highp float;

varying vec2 at;       // точка экрана
varying vec2 shore;    // где напротив неё вода и где кончается мокрый песок
uniform float unit;    // размер волн
uniform float time;
uniform float wide;    // 1, если вода справа, и 0, если снизу
uniform vec4 calm;     // спокойное место под текстом: слева, сверху, справа, снизу
uniform vec4 rings[${MAX_RINGS}];  // круги на воде: x, y, возраст, сила

float random(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(random(i), random(i + vec2(1, 0)), f.x),
    mix(random(i + vec2(0, 1)), random(i + vec2(1, 1)), f.x),
    f.y);
}

float clouds(vec2 p) {
  float sum = 0., size = .53;
  for (int i = 0; i < 4; i++) {
    sum += size * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; // поворот прячет клетки шума
    size *= .5;
  }
  return sum;
}

// Солнечная сетка на дне. Известный приём: точку несколько раз сносит волнами,
// и свет собирается там, где волны сошлись.
float sunlight(vec2 p, float t) {
  p = mod(p * 6.28318, 6.28318) - 250.;
  vec2 q = p;
  float sum = 1.;
  for (int i = 0; i < 4; i++) {
    float s = t * (1. - 3.5 / float(i + 1));
    q = p + vec2(cos(s - q.x) + sin(s + q.y), sin(s - q.y) + cos(s + q.x));
    sum += 1. / length(vec2(p.x / (sin(q.x + s) / .005), p.y / (cos(q.y + s) / .005)));
  }
  return min(1.2, pow(abs(1.17 - pow(sum / 4., 1.4)), 8.));
}

// 1 под текстом, а дальше от него плавно сходит на нет.
float quietness() {
  if (calm.z <= calm.x) return 0.;
  vec2 outside = max(max(calm.xy - at, at - calm.zw), 0.) / unit;
  return 1. - smoothstep(.01, .26, length(outside));
}

vec3 sand(vec2 uv, float toWater, float toWet) {
  float grain = (random(gl_FragCoord.xy) - .5) * .03;
  float ripples = clouds(uv * vec2(9., 26.) + clouds(uv * 3.) * 2.) - .5;
  vec3 dry = vec3(.957, .927, .888) + grain + ripples * .05;
  vec3 damp = vec3(.835, .775, .705) + grain * .7 + ripples * .03;
  float edge = (clouds(uv * 6.) - .5) * .05;
  float wetness = max(smoothstep(-.035, .01, toWet + edge * .6) * .75, smoothstep(-.12, -.01, toWater + edge));
  vec3 color = mix(dry, damp, wetness);
  // Тонкая полоска пены там, докуда дошла волна, и тень под кромкой воды.
  color += .12 * smoothstep(.004, 0., abs(toWet)) * smoothstep(.45, .7, clouds(uv * 30.)) * step(toWater, -.01);
  return color * (1. - .10 * smoothstep(-.014, 0., toWater));
}

vec3 water(vec2 uv, float depth) {
  vec2 bend = vec2(clouds(uv * 3. + time * .1), clouds(uv * 3. - time * .08)) * .12;
  float glint = 0.;
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (rings[i].w <= 0.) continue;
    vec2 away = (at - rings[i].xy) / unit;
    float far = length(away), front = far - rings[i].z * .2;
    float wave = sin(front * 95.) * exp(-front * front * 900.) * exp(-rings[i].z * 1.7) * rings[i].w;
    glint += wave;
    bend += away / (far + .001) * wave * .06;
  }

  vec3 shallow = vec3(.58, .88, .84), middle = vec3(.05, .56, .63), deep = vec3(.012, .37, .48);
  float d = smoothstep(0., .6, depth);
  vec3 color = mix(mix(shallow, middle, smoothstep(0., .3, d)), deep, smoothstep(.3, 1., d));
  color += vec3(.04, .05, .03) * clouds(uv * 2.2);

  float light = sunlight(uv * .85 + bend, time * .5 + 3.) + .5 * sunlight(uv * 1.7 - bend + .3, time * .4 + 9.);
  float quiet = quietness() * smoothstep(.02, .1, depth);
  color = mix(color, vec3(.008, .30, .41), quiet * .85);
  color += vec3(.60, .80, .70) * light * mix(.26, .36, d) * (1. - quiet * .9);

  return color + glint * .16;
}

void main() {
  vec2 uv = at / unit;
  float across = mix(at.y, at.x, wide), along = mix(at.x, at.y, wide) / unit;
  float toWater = (across - shore.x) / unit, toWet = (across - shore.y) / unit;

  vec3 color = vec3(0.);
  if (toWater < .08) color = sand(uv, toWater, toWet);
  if (toWater > -.004) {
    // У самого берега сквозь воду видно песок.
    float cover = smoothstep(-.004, .006, toWater) * mix(.5, 1., smoothstep(0., .07, toWater));
    color = mix(color, water(uv, toWater), cover);
  }

  float foam = smoothstep(.016, 0., abs(toWater - .004)) * (.6 + .6 * clouds(uv * 38. + time * .3));
  if (toWater > 0. && toWater < .2) {
    foam += .6 * smoothstep(.54, .70, clouds(uv * 24. + time * vec2(.15, .05))) * smoothstep(.12, 0., toWater);
    float second = toWater - .115 - (noise(vec2(along * 5., time * .18 + 9.)) - .5) * .06;
    foam += .5 * smoothstep(.010, 0., abs(second)) * smoothstep(.45, .62, clouds(uv * 14. + time * .1)) * (1. - quietness());
  }
  gl_FragColor = vec4(mix(color, vec3(1.), clamp(foam, 0., .96)), 1.);
}`;
