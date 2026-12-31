import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, nodeAsShown, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { parseSvg, svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '../index';

export type Shown = { fill?: { paint?: { color?: string; opacity?: number } } | null; stroke?: { paint?: { color?: string }; width?: unknown; dash?: number[]; dashOffset?: unknown } };

/** `body` parsed, drafted into a scene and bound; `dataAt(source, ms)` is what element `source`'s node shows there. */
export function play(body: string) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const timeline = hosted.animator.timeline({ ...bindClip(parsed.clip!, svgClipBinder(scene, parsed, drafts)), autoplay: false });
  const dataAt = (source: string, ms: number): Shown => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    const id = drafts.find((d) => d.source === source)!.id as NodeId;
    return nodeAsShown(scene.overrides, scene.get(id)!).data as Shown;
  };
  /** The fill color every mark shows at `ms`. */
  const fillsAt = (ms: number): (string | undefined)[] => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
    return drafts.filter((d) => d.kind === 'mark').map((d) => (nodeAsShown(scene.overrides, scene.get(d.id as NodeId)!).data as Shown).fill?.paint?.color);
  };
  return { dataAt, fillsAt };
}
