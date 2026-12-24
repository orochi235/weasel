import { expect, it } from 'vitest';
import { sameGpu } from './sameGpu';

const APPLE = 'ANGLE Metal Renderer: Apple M5 Max';
const pair = (gl: string, vendor: string, rest = '', unmasked = true) =>
  sameGpu({ gl: { name: gl, unmasked }, gpu: { name: `${vendor} ${rest}`.trim(), vendor } });

it.each([
  [APPLE, 'apple', 'metal-3'],
  [`ANGLE (Apple, ${APPLE}, Unspecified Version)`, 'apple', 'metal-3'],
  ['ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'nvidia', 'lovelace'],
  ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 630 (CFL GT2), OpenGL 4.6)', 'intel', 'gen-9'],
])('admits one GPU under both backends: %s and %s', (gl, vendor, architecture) => {
  expect(pair(gl, vendor, architecture)).toBe(true);
});

it.each([
  ['software WebGL', 'ANGLE (Mesa, llvmpipe (LLVM 15.0.7, 256 bits), OpenGL 4.5)', 'intel', 'gen-9'],
  ['software WebGPU', APPLE, 'google', 'swiftshader'],
  ['a software renderer that names a vendor', 'ANGLE (Intel, Microsoft Basic Render Driver, D3D11)', 'intel', ''],
  ['two GPUs', 'ANGLE (Intel, Intel(R) UHD Graphics 630, D3D11)', 'nvidia', 'lovelace'],
  ['a WebGL name of two vendors', 'ANGLE (Apple, AMD Radeon Pro 5500M, OpenGL 4.1)', 'amd', ''],
  ['a WebGL name of no vendor', 'WebKit WebGL', 'apple', 'metal-3'],
  ['an adapter that names no vendor', APPLE, '', 'metal-3'],
  ['nothing named', '', '', ''],
])('refuses %s', (_, gl, vendor, architecture) => {
  expect(pair(gl, vendor, architecture)).toBe(false);
});

it('refuses a masked WebGL name, whatever it says', () => {
  expect(pair(APPLE, 'apple', 'metal-3', false)).toBe(false);
});
