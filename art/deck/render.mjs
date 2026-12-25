/**
 * Make the pictures of the deck of Nova Station:
 *
 *   node art/deck/render.mjs OUT [wide|tall] [height] [passes] [front]
 *
 * It writes OUT/deck-<view>.png, clear where the window is. With `front` it is only the star table. The light is followed backwards, twice
 * for each pixel in each pass.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { deckShader, views } from './deck.mjs';

const [out = 'deck', name = 'wide', height = '1200', passes = '300', front] = process.argv.slice(2);
const view = views[name];
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=metal'] });
const page = await browser.newPage();
await page.setContent('<canvas></canvas>');
const started = performance.now();
const png = await page.evaluate(
  async ([source, passes, wide, high]) => {
    const canvas = document.createElement('canvas');
    canvas.width = wide;
    canvas.height = high;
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
    const show = program(`#version 300 es
      precision highp float; uniform sampler2D uSum; uniform float uCount; out vec4 c;
      void main() { vec4 s = texelFetch(uSum, ivec2(gl_FragCoord.xy), 0) / uCount; vec3 x = s.rgb / max(s.a, 1e-4) * 0.62;
        x = x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14); x = clamp(x, 0.0, 1.0);
        c = vec4(mix(12.92 * x, 1.055 * pow(x, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, x)), s.a); }`);
    const sum = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, sum);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, wide, high);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sum, 0);
    gl.viewport(0, 0, wide, high);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.useProgram(trace);
    gl.uniform2f(gl.getUniformLocation(trace, 'uSize'), wide, high);
    const seed = gl.getUniformLocation(trace, 'uSeed');
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.enable(gl.SCISSOR_TEST);
    // In strips, so that the graphics chip is never kept for long from drawing the screen.
    const strip = Math.ceil(2 ** 18 / wide);
    const one = new Float32Array(4);
    for (let i = 0; i < passes; i++) {
      gl.uniform1f(seed, i + 1);
      for (let y = 0; y < high; y += strip) {
        gl.scissor(0, y, wide, strip);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.readPixels(0, y, 1, 1, gl.RGBA, gl.FLOAT, one);
        await new Promise((next) => setTimeout(next));
      }
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, sum);
    gl.useProgram(show);
    gl.uniform1f(gl.getUniformLocation(show, 'uCount'), passes * 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas.toDataURL('image/png');
  },
  [
    deckShader(view, front === 'front'),
    Number(passes),
    Math.round(Number(height) * view.aspect),
    Number(height),
  ],
);
writeFileSync(
  `${out}/deck-${name}${front ? '-front' : ''}.png`,
  Buffer.from(png.split(',')[1], 'base64'),
);
console.log(`${name} ${((performance.now() - started) / 1000).toFixed(1)} s`);
await browser.close();
