// Checked by the typecheck, never run: a viewport whose outer data is not its source layers' names the mapper.
import type { RenderLayer } from 'core/layers/render';
import { createViewportLayer } from './viewportLayer';

interface Outer { n: number }
interface Inner { nested: { label: string } }

declare const innerLayer: RenderLayer<Inner>;
declare const outerLayer: RenderLayer<Outer>;
const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const bounds = () => ({ x: 0, y: 0, width: 10, height: 10 });

// Outer data the source layers cannot read needs `data`.
// @ts-expect-error an Outer is no Inner, so the source layers need `data`
export const unmapped = createViewportLayer<Outer, Inner>({ id: 'v', label: 'v', source: [innerLayer], view, bounds });
export const mapped = createViewportLayer<Outer, Inner>({
  id: 'v', label: 'v', source: [innerLayer], view, bounds, data: (o) => ({ nested: { label: String(o.n) } }),
});

// Data the source layers can read as it is leaves `data` optional.
export const same = createViewportLayer<Outer>({ id: 'v', label: 'v', source: [outerLayer], view, bounds });
export const wider = createViewportLayer<Outer & Inner, Inner>({ id: 'v', label: 'v', source: [innerLayer], view, bounds });
export const contextual: RenderLayer<Outer> = createViewportLayer({ id: 'v', label: 'v', source: [outerLayer], view, bounds });
declare const anyLayer: RenderLayer<unknown>;
export const inferred = createViewportLayer({ id: 'v', label: 'v', source: [anyLayer], view, bounds });
// Nothing says what the outer data is, so it is `unknown`, which these layers cannot read.
// @ts-expect-error unknown outer data needs `data` for Outer layers
export const uninferred = createViewportLayer({ id: 'v', label: 'v', source: [outerLayer], view, bounds });
export const unknownData = createViewportLayer<unknown, unknown>({ id: 'v', label: 'v', source: () => [], view, bounds });
