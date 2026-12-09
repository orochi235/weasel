# core.canvas.part1_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Compared all 29 area files with the prior reviewed state and inspected changed code and its callers. Checked the WebGPU retry timer change against the registry timer helper. The finite retry delay still resolves the wait before a new device lookup. The existing sampling finding still applies. No runtime tests run.

### Low — Eyedropper sampling can run one backing pixel past the canvas edge

`packages/core/src/canvas/layerSample.ts:55` checks the CSS bounds before flooring the scaled sample position. The backing width rounds independently. At 101 CSS pixels and a device ratio of 1.25, the buffer is 126 pixels wide, but CSS x = 100.9 selects backing column 126, outside the buffer.
