// A render worker with a `drawOne` of its own: what it paints, the page has no code for.
import { serveSceneRender } from '@weasel-js/core/render-worker';

const COLORS: Record<string, string> = { a: '#00aa00', b: '#0000ff80', note: '#ff00ff' };

serveSceneRender({
  drawOne: ((node: { layer: string }, pose: { x: number; y: number; width: number; height: number }) => [
    { kind: 'path', path: { kind: 'rect', ...pose }, fill: { paint: { kind: 'solid', color: COLORS[node.layer] } } },
  ]) as never,
});
