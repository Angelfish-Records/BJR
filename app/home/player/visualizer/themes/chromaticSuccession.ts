import { createProgram, makeFullscreenTriangle } from "../gl";
import type { Theme, ThemePlaybackContext } from "../types";
import {
  CELL_COUNT,
  ChromaticClock,
  GRID_HEIGHT,
  GRID_WIDTH,
  recordingSeed,
  unit,
} from "./chromaticSuccessionSimulation";

const VS = `#version 300 es
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uState;
uniform vec2 uResolution;
uniform float uBlend;
uniform float uProgress;
uniform float uEnergy;
const ivec2 GRID = ivec2(64, 36);
const vec3 PALETTE[9] = vec3[9](
  vec3(0.018, 0.022, 0.029),
  vec3(0.65, 0.17, 0.19),
  vec3(0.79, 0.35, 0.12),
  vec3(0.76, 0.61, 0.22),
  vec3(0.18, 0.56, 0.34),
  vec3(0.12, 0.57, 0.59),
  vec3(0.19, 0.35, 0.75),
  vec3(0.43, 0.25, 0.68),
  vec3(0.67, 0.23, 0.48)
);
ivec2 stateAt(ivec2 cell) {
  return ivec2(floor(texelFetch(uState, clamp(cell, ivec2(0), GRID - 1), 0).rg * 255.0 + 0.5));
}
void main() {
  // A stable lattice of square cells; fill the presentation by cropping,
  // rather than changing cell identity or stretching the world.
  vec2 scale = uResolution / max(uResolution.x / float(GRID.x), uResolution.y / float(GRID.y));
  vec2 lattice = (vUv - 0.5) * scale + vec2(GRID) * 0.5;
  ivec2 cell = ivec2(floor(lattice));
  vec2 local = fract(lattice);
  ivec2 state = stateAt(cell);
  float blend = smoothstep(0.0, 1.0, uBlend);
  vec3 colour = mix(PALETTE[state.x], PALETTE[state.y], blend);
  float occupied = mix(float(state.x != 0), float(state.y != 0), blend);
  float converted = float(state.x != state.y) * sin(3.14159265 * blend);
  vec2 distanceToEdge = min(local, 1.0 - local);
  float edge = min(distanceToEdge.x, distanceToEdge.y);
  float aa = max(fwidth(lattice.x), fwidth(lattice.y));
  float gap = smoothstep(0.035 - aa, 0.035 + aa, edge);
  float boundary = 0.0;
  if (state.y != stateAt(cell + ivec2(-1, 0)).y) boundary = max(boundary, 1.0 - smoothstep(0.03, 0.24, local.x));
  if (state.y != stateAt(cell + ivec2(1, 0)).y) boundary = max(boundary, 1.0 - smoothstep(0.03, 0.24, 1.0 - local.x));
  if (state.y != stateAt(cell + ivec2(0, -1)).y) boundary = max(boundary, 1.0 - smoothstep(0.03, 0.24, local.y));
  if (state.y != stateAt(cell + ivec2(0, 1)).y) boundary = max(boundary, 1.0 - smoothstep(0.03, 0.24, 1.0 - local.y));
  float chapter = smoothstep(0.15, 0.85, uProgress);
  float material = 0.79 + 0.21 * smoothstep(0.0, 0.45, edge);
  vec3 surface = colour * material * (0.84 + 0.12 * chapter);
  surface += colour * occupied * (boundary * (0.12 + 0.20 * chapter) + converted * (0.25 + 0.30 * uEnergy));
  surface = mix(vec3(0.009, 0.012, 0.018), surface, gap);
  float vignette = 1.0 - 0.22 * smoothstep(0.22, 0.72, length(vUv - 0.5));
  fragColor = vec4(clamp(surface * vignette, 0.0, 1.0), 1.0);
}`;

export function createChromaticSuccessionTheme(
  getPlayback?: () => ThemePlaybackContext,
): Theme {
  const clock = new ChromaticClock();
  const pixels = new Uint8Array(CELL_COUNT * 2);
  let program: WebGLProgram | null = null;
  let triangle: ReturnType<typeof makeFullscreenTriangle> | null = null;
  let texture: WebGLTexture | null = null;
  let uploadedRevision = -1;
  let resolution: WebGLUniformLocation | null = null;
  let blend: WebGLUniformLocation | null = null;
  let progress: WebGLUniformLocation | null = null;
  let energy: WebGLUniformLocation | null = null;
  let state: WebGLUniformLocation | null = null;

  function dispose(gl: WebGL2RenderingContext): void {
    if (texture) gl.deleteTexture(texture);
    if (triangle) {
      gl.deleteBuffer(triangle.buf);
      gl.deleteVertexArray(triangle.vao);
    }
    if (program) gl.deleteProgram(program);
    texture = null;
    triangle = null;
    program = null;
    uploadedRevision = -1;
  }

  return {
    name: "chromatic-succession",
    init(gl) {
      if (program && triangle && texture) return;
      const active = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
      gl.activeTexture(gl.TEXTURE0);
      const binding = gl.getParameter(
        gl.TEXTURE_BINDING_2D,
      ) as WebGLTexture | null;
      try {
        program = createProgram(gl, VS, FS);
        triangle = makeFullscreenTriangle(gl);
        texture = gl.createTexture();
        if (!texture)
          throw new Error("Chromatic Succession state texture creation failed");
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG8, GRID_WIDTH, GRID_HEIGHT);
        resolution = gl.getUniformLocation(program, "uResolution");
        blend = gl.getUniformLocation(program, "uBlend");
        progress = gl.getUniformLocation(program, "uProgress");
        energy = gl.getUniformLocation(program, "uEnergy");
        state = gl.getUniformLocation(program, "uState");
      } catch (error) {
        dispose(gl);
        throw error;
      } finally {
        gl.bindTexture(gl.TEXTURE_2D, binding);
        gl.activeTexture(active);
      }
    },
    render(gl, opts) {
      if (!program || !triangle || !texture) return;
      const playback = getPlayback?.();
      const chapter = unit(opts.trackProgress01);
      const offline = opts.mode === "offline";
      const identity = playback?.recordingId ?? "";
      const audio = playback && !playback.playing ? { energy: 0 } : opts.audio;
      clock.advance({
        time: opts.time,
        progress: chapter,
        seed: opts.seed ?? recordingSeed(identity),
        identity,
        seekVersion: playback?.seekVersion ?? 0,
        seeking: playback?.seeking ?? false,
        audio,
        injectAudio: playback?.playing ?? true,
        offline,
      });
      const active = gl.getParameter(gl.ACTIVE_TEXTURE) as number;
      gl.activeTexture(gl.TEXTURE0);
      const binding = gl.getParameter(
        gl.TEXTURE_BINDING_2D,
      ) as WebGLTexture | null;
      try {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        if (uploadedRevision !== clock.revision) {
          for (let i = 0; i < CELL_COUNT; i += 1) {
            pixels[i * 2] = clock.grid.previous[i];
            pixels[i * 2 + 1] = clock.grid.current[i];
          }
          gl.texSubImage2D(
            gl.TEXTURE_2D,
            0,
            0,
            0,
            GRID_WIDTH,
            GRID_HEIGHT,
            gl.RG,
            gl.UNSIGNED_BYTE,
            pixels,
          );
          uploadedRevision = clock.revision;
        }
        gl.useProgram(program);
        gl.bindVertexArray(triangle.vao);
        gl.uniform1i(state, 0);
        gl.uniform2f(resolution, opts.width, opts.height);
        gl.uniform1f(blend, clock.interpolation);
        gl.uniform1f(progress, chapter);
        gl.uniform1f(energy, unit(audio.energy));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } finally {
        gl.bindVertexArray(null);
        gl.useProgram(null);
        gl.bindTexture(gl.TEXTURE_2D, binding);
        gl.activeTexture(active);
      }
    },
    dispose,
  };
}
