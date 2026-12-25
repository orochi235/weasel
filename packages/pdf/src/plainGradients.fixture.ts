/** sRGB gradients with no easing, for a test that holds the bytes a PDF writes for them. */
import type { CommandPaint, GradStop } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';

const linear = (stops: GradStop[], opacity?: number): CommandPaint => ({ kind: 'linear-gradient', from: { x: 1, y: 2 }, to: { x: 30, y: 40 }, units: 'local', stops, opacity });
const filled = (paint: CommandPaint): DrawCommand => ({ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 50, height: 40 }, fill: { paint } });
const OPAQUE: GradStop[] = [{ offset: 0.9, color: '#8b0f5d' }, { offset: 0.1, color: '#14ee62' }, { offset: 0.37, color: '#70919e' }];
const FADING: GradStop[] = [{ offset: -0.4, color: '#8b0f5dcc' }, { offset: 0.3, color: '#14ee6240' }, { offset: 0.8, color: '#70919e00' }, { offset: 1.3, color: '#fff' }];
const HARD: GradStop[] = [{ offset: 0, color: '#f00' }, { offset: 0.5, color: '#0f0' }, { offset: 0.5, color: '#00f' }, { offset: 1, color: '#fff' }, { offset: 1, color: '#000' }];

export const PLAIN: readonly (readonly [name: string, commands: readonly DrawCommand[]])[] = [
  ['opaque', [filled(linear(OPAQUE))]],
  ['fading', [filled(linear(FADING, 0.7))]],
  ['hard', [filled(linear(HARD)), filled({ kind: 'radial-gradient', center: { x: 9, y: 9 }, radius: 7, units: 'local', stops: HARD })]],
  ['conic', [filled({ kind: 'conic-gradient', center: { x: 9, y: 9 }, angle: 1, units: 'local', stops: OPAQUE })]],
  ['matrix', [{ kind: 'group', colorMatrix: [2, 0, 0, 0, 0, 0, 1, 0, 0, 0.2, 0, 0, 0.5, 0, 0, 0, 0, 0, 1, -0.1], children: [filled(linear(FADING))] }]],
];
