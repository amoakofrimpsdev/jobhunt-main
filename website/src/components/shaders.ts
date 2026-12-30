// Every dot is one job. A dot's place, colour and fall come from its number alone, so there is nothing to store:
// the graphics card works all 1,282,843 out from gl_VertexID. Dots leave from the highest number down.
export const VERTEX = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes, uMouse, uSlots[10];
uniform float uFrom, uKeep, uT, uSize, uFull, uFinal, uSlot, uIntro, uDpr;
uniform uint uStride;
out vec3 vColor; out float vSize;
float hash(uint n) { n = (n ^ 61u) ^ (n >> 16u); n *= 9u; n ^= n >> 4u; n *= 668265261u; n ^= n >> 15u; return float(n) / 4294967295.0; }
const vec3 PINK = vec3(1., .302, .545), TEAL = vec3(.102, .227, .227), LAV = vec3(.722, .643, .929), PEACH = vec3(1., .69, .518), OCHRE = vec3(.91, .725, .29), MINT = vec3(.643, .831, .773);
void main() {
  uint id = uint(gl_VertexID) * uStride;
  float n = float(id), h1 = hash(id + 7u), h2 = hash(id * 3u + 1u), h3 = hash(id * 5u + 2u);
  // The R2 sequence: any first n dots are spread evenly, so thinning never leaves holes.
  vec2 uv = vec2(float(id * 3242174889u), float(id * 2447445414u)) / 4294967296.0;
  uv = fract(uv + (vec2(h2, h3) - .5) * .6 / sqrt(max(uKeep, 40.)));
  float aspect = uRes.x / uRes.y;

  // Large soft shapes with grainy edges, like a risograph print.
  vec2 p = vec2(uv.x * aspect, uv.y) * 2.1;
  float f = sin(p.x * 1.7 + sin(p.y * 2.3 + 1.) * 1.3) + sin(p.y * 2.6 - p.x * 1.1 + sin(p.x * 1.9) * 1.1) + (h1 - .5) * 1.15;
  vColor = f < -1.05 ? TEAL : f < -.45 ? LAV : f < .1 ? PINK : f < .6 ? PEACH : f < 1.15 ? OCHRE : MINT;

  // On the first screen the dots lie in a drift below the words; then they fill the window.
  float wide = clamp(aspect / 1.4, .4, 1.);
  float edge = .66 + .05 * sin(uv.x * 6.5 * wide + .6) * wide + .03 * sin(uv.x * 13. * wide + 2.);
  vec2 pos = vec2(uv.x, mix(edge + (1.03 - edge) * pow(uv.y, .55), uv.y * 1.04 - .02, uFull));

  float rain = clamp((uIntro - h1 * .55) / .45, 0., 1.);
  pos.y -= (1. - rain) * (1. - rain) * 1.15;

  if (n >= uKeep) {
    float t = clamp((uT - h2 * .55) / .45, 0., 1.);
    pos.y += t * t * 1.25;
    pos.x += (h3 - .5) * .1 * t;
    if (t >= 1.) pos.y = 9.;
  }
  vec2 px = pos * uRes;
  vec2 d = px - uMouse;
  float reach = 110. * uDpr, l = length(d);
  if (l < reach && l > .5) px += d / l * (1. - l / reach) * (1. - l / reach) * 60. * uDpr * (1. - uFinal);

  float size = uSize;
  if (id < 10u) {
    float t = smoothstep(h1 * .3, .7 + h1 * .3, uFinal);
    px = mix(px, uSlots[id], t);
    size = mix(size, uSlot, t);
    uint c = id % 5u;
    vColor = mix(vColor, c == 0u ? PINK : c == 1u ? OCHRE : c == 2u ? MINT : c == 3u ? LAV : PEACH, t);
  }
  vSize = size;
  gl_PointSize = size;
  gl_Position = vec4(px.x / uRes.x * 2. - 1., 1. - px.y / uRes.y * 2., 0., 1.);
}`;

export const FRAGMENT = `#version 300 es
precision mediump float;
in vec3 vColor; in float vSize; out vec4 o;
void main() {
  float a = 1.;
  if (vSize > 2.5) a = clamp((.5 - length(gl_PointCoord - .5)) * vSize, 0., 1.);
  o = vec4(vColor * a, a);
}`;
