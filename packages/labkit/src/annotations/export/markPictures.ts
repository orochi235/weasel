import { asNodeId } from '@weasel-js/core';
import { captureTarget } from './capture';
import { type MarkDrawOptions, resolveMarkStyle } from './drawOne';
import { fitMarksToContent, rescaledPose, sceneBoxOf } from '../markModel/markContent';
import type { MarkPose, MarkScene } from '../markModel/markScenes';
import { settledMarkData } from '../markModel/markShape';
import type {
  AnnotationData,
  AnnotationMeaning,
  AnnotationsApi,
  AnnotationTargetInfo,
  CaptureResult,
} from '../types';

/** What drawing a target's marks outside its pane reads. */
export interface MarkPicturesOptions {
  scenes: ReadonlyMap<string, MarkScene>;
  openScene: (target: string) => MarkScene;
  targetOf: (id: string) => AnnotationTargetInfo | undefined;
  /** The config a mark is judged stale against, read at each draw. */
  config: () => unknown;
  meaning: () => AnnotationMeaning | undefined;
  onCapture?: (result: CaptureResult) => void;
}

/** The store's pictures of its marks: as an overview paints them, and as an export draws them over a target. */
export function createMarkPictures(
  o: MarkPicturesOptions,
): Pick<AnnotationsApi, 'paintedMarks' | 'capture'> {
  /** How a target's marks are drawn right now — one answer for an export and an overview, so neither can disagree
   *  on a color or a dash. */
  const drawOptionsFor = (info: AnnotationTargetInfo): MarkDrawOptions => ({
    content: info.content,
    positionDependsOn: info.positionDependsOn,
    positionValues: info.positionValues,
    config: o.config(),
    meaning: o.meaning(),
  });

  return {
    paintedMarks(target) {
      const info = o.targetOf(target);
      const scene = o.scenes.get(target);
      if (!info || !scene) return [];
      const draw = drawOptionsFor(info);
      const box = sceneBoxOf(scene);
      return [...scene.renderOrder()].flatMap((id) => {
        const node = scene.get(asNodeId(String(id)));
        if (!node) return [];
        // Read, not fitted: an overview may paint while it renders.
        const pose =
          box && info.content.width > 0 && info.content.height > 0
            ? rescaledPose(node.pose as MarkPose, box, info.content)
            : (node.pose as MarkPose);
        const data = settledMarkData(node.data as AnnotationData, pose, info.content);
        return [{ mark: { pose, data }, style: resolveMarkStyle(data, draw) }];
      });
    },

    async capture(target, captureOpts) {
      const info = o.targetOf(target);
      if (!info) throw new Error(`[labkit] no annotation target called '${target}'`);
      const scene = o.openScene(target);
      fitMarksToContent(scene, info.content);
      const result = await captureTarget(
        {
          target,
          scene,
          draw: drawOptionsFor(info),
          base: info.base,
          onWarn: (message) => console.warn(`[labkit] capture: ${message}`),
        },
        captureOpts,
      );
      o.onCapture?.(result);
      return result;
    },
  };
}
