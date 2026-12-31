/** A Lottie import put in a scene and bound, as a consumer would, for tests to seek and read. */
import { bindClip, createHostedAnimator } from '@weasel-js/animator';
import { createScene, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { svgClipBinder, svgDraftSpecs, svgNodesToKitDrafts, type SvgDraftPose } from '@weasel-js/svg';
import { readLottie } from './read';

type Data = Record<string, unknown>;

export function playLottie(json: unknown) {
  const warnings: string[] = [];
  const imported = readLottie(json, { onWarn: (m) => warnings.push(m) });
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  let n = 0;
  const drafts = svgNodesToKitDrafts(imported, () => `n${++n}`);
  for (const spec of svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition as PoseComposition<SvgDraftPose> })) scene.add(spec as never);
  const trims = hosted.animator.trimOverrides;
  const binder = svgClipBinder(scene, imported, drafts, { trims });
  const timeline = hosted.animator.timeline({ ...bindClip(imported.clip, binder), autoplay: false });
  /** Shows the frame at `ms`. */
  const at = (ms: number) => {
    timeline.seek(ms);
    clock += 16;
    hosted.tick(clock);
  };
  const idOf = (source: string) => {
    const d = drafts.find((x) => x.source === source);
    if (!d) throw new Error(`no draft from #${source}`);
    return d.id as NodeId;
  };
  return { imported, warnings, scene, drafts, at, idOf, trims, dispose: () => hosted.dispose() };
}
