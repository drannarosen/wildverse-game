/**
 * Make the pictures of the things in Signal Decoder:
 *
 *   node art/things/render.mjs OUT [name ...]
 *
 * It writes OUT/<name>.png, 512 pixels square, with nothing behind the thing. The light is worked out
 * by following it backwards, 800 times for each pixel. art/things/pack.py makes the game's files.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { shader } from './shader.mjs';
import { things } from './things.mjs';

const [out = 'things', ...only] = process.argv.slice(2);
const passes = Number(process.env.PASSES ?? 200);
mkdirSync(out, { recursive: true });
const moon = readFileSync(new URL('../../src/scene/earth/moon.webp', import.meta.url)).toString(
  'base64',
);
const browser = await chromium.launch({ args: ['--use-angle=metal'] });
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
for (const name of only.length > 0 ? only : Object.keys(things)) {
  const started = performance.now();
  const size = Number(process.env.SIZE ?? things[name].size ?? 512);
  const png = await page.evaluate(
    async ([source, passes, size, moon]) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const gl = canvas.getContext('webgl2', {
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      });
      gl.getExtension('EXT_color_buffer_float');
      gl.getExtension('EXT_float_blend');
      const program = (fragment) => {
        const made = gl.createProgram();
        const flat =
          '#version 300 es\nvoid main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(p * 4.0 - 1.0, 0, 1); }';
        for (const [kind, code] of [
          [gl.VERTEX_SHADER, flat],
          [gl.FRAGMENT_SHADER, fragment],
        ]) {
          const part = gl.createShader(kind);
          gl.shaderSource(part, code);
          gl.compileShader(part);
          if (!gl.getShaderParameter(part, gl.COMPILE_STATUS))
            throw new Error(gl.getShaderInfoLog(part));
          gl.attachShader(made, part);
        }
        gl.linkProgram(made);
        return made;
      };
      const trace = program(source);
      // As the eye and a camera do, it lets the brightest light roll off softly.
      const show = program(`#version 300 es
        precision highp float; uniform sampler2D uSum; uniform float uCount; out vec4 c;
        void main() { vec4 s = texelFetch(uSum, ivec2(gl_FragCoord.xy), 0) / uCount; vec3 x = s.rgb / max(s.a, 1e-4) * 0.46;
          x = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14); x = clamp(x, 0.0, 1.0);
          c = vec4(mix(12.92 * x, 1.055 * pow(x, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)), s.a); }`);
      const image = new Image();
      image.src = `data:image/webp;base64,${moon}`;
      await image.decode();
      const texture = (unit) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, t);
        return t;
      };
      texture(1);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      const sum = texture(0);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, size, size);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0);
      gl.viewport(0, 0, size, size);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.useProgram(trace);
      gl.uniform1i(gl.getUniformLocation(trace, 'uMoon'), 1);
      gl.uniform2f(gl.getUniformLocation(trace, 'uSize'), size, size);
      const seed = gl.getUniformLocation(trace, 'uSeed');
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      const one = new Float32Array(4);
      for (let i = 0; i < passes; i++) {
        gl.uniform1f(seed, i + 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        // Wait for it now and then, or the graphics chip is kept from drawing the screen.
        if (i % 4 === 3) {
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one);
          await new Promise((next) => setTimeout(next));
        }
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sum);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.useProgram(show);
      gl.uniform1i(gl.getUniformLocation(show, 'uSum'), 0);
      gl.uniform1f(gl.getUniformLocation(show, 'uCount'), passes * 4);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const done = canvas.toDataURL('image/png');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return done;
    },
    [shader(things[name]), passes, size, moon],
  );
  writeFileSync(`${out}/${name}.png`, Buffer.from(png.split(',')[1], 'base64'));
  console.log(`${name} ${((performance.now() - started) / 1000).toFixed(1)} s`);
}
await browser.close();
