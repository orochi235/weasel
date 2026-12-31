import { asNodeId } from '@weasel-js/core';
import { fromShape, roundFrac, roundPoints, worldToFrac } from './frac';
import { sceneBoxOf } from './markContent';
import { markIdOf, splitMarkId } from './markId';
import type { MarkPose, MarkScene } from './markScenes';
import { settledMarkData } from './markShape';
import type { Annotation, AnnotationTargetInfo, FracRect } from '../types';

type Content = { width: number; height: number };

/** What the read side needs: the scenes, and where each target is. */
export interface MarkReadsOptions {
  scenes: ReadonlyMap<string, MarkScene>;
  targets: () => readonly AnnotationTargetInfo[];
  contentOf: (target: string) => Content;
}

/** A scene node found behind a public mark id. */
export interface FoundMark {
  target: string;
  node: NonNullable<ReturnType<MarkScene['get']>>;
  scene: MarkScene;
}

/** A mark's exact bounds, as fractions of its target's content box before any rounding, beside the public
 *  `Annotation`, rounded once from them. A spatial test reads `exact`; only what it returns is rounded. */
export interface PlacedMark {
  exact: FracRect;
  annotation: Annotation;
}

/** The store's answers about its scenes, in fractions of a target's content box. */
export interface MarkReads {
  /** One mark as the public `Annotation`, or undefined. */
  project(target: string, node: string): Annotation | undefined;
  /** A target's marks in paint order. */
  marksOn(target: string): Annotation[];
  /** A target's marks in paint order, each with its exact bounds. */
  placedOn(target: string): PlacedMark[];
  /** Every mark on every live target. */
  all(): Annotation[];
  /** Every target with a scene, in declaration order, then any whose target
   *  the instrument has since stopped declaring, so its marks are not lost. */
  liveTargets(): string[];
  /** The node behind a public id, or undefined. */
  nodeOf(id: string): FoundMark | undefined;
  /** Every selected mark's public id, target by target. */
  selection(): string[];
}

export function createMarkReads({ scenes, targets, contentOf }: MarkReadsOptions): MarkReads {
  const place = (target: string, node: string): PlacedMark | undefined => {
    const scene = scenes.get(target);
    const found = scene?.get(asNodeId(node));
    if (!scene || !found) return undefined;
    // The box its poses are in, which a resize not yet fitted to leaves behind the target's own.
    const content = sceneBoxOf(scene) ?? contentOf(target);
    const pose = found.pose as MarkPose;
    const { shape, ...data } = settledMarkData(found.data, pose, content);
    const exact = worldToFrac(pose, content);
    // Vertices come from the exact box and are rounded once, as the box is: rebuilt from a rounded box they would
    // carry its rounding error, scaled, into their own.
    const points =
      data.kind === 'point'
        ? roundPoints([{ x: exact.x, y: exact.y }])
        : shape && roundPoints(fromShape(shape, exact));
    const annotation = {
      ...data,
      target,
      id: markIdOf(target, node),
      frac: roundFrac(exact),
      ...(points ? { points } : {}),
    };
    return { exact, annotation };
  };
  const project = (target: string, node: string): Annotation | undefined =>
    place(target, node)?.annotation;

  const liveTargets = (): string[] => {
    const declared = targets().map((t) => t.id);
    const rest = [...scenes.keys()].filter((id) => !declared.includes(id));
    return [...declared, ...rest];
  };

  const placedOn = (target: string): PlacedMark[] => {
    const scene = scenes.get(target);
    if (!scene) return [];
    const out: PlacedMark[] = [];
    for (const id of scene.renderOrder()) {
      const m = place(target, String(id));
      if (m) out.push(m);
    }
    return out;
  };
  const marksOn = (target: string): Annotation[] => placedOn(target).map((m) => m.annotation);

  const nodeOf = (id: string): FoundMark | undefined => {
    const parts = splitMarkId(id);
    if (!parts) return undefined;
    const scene = scenes.get(parts.target);
    const node = scene?.get(asNodeId(parts.node));
    return node && scene ? { target: parts.target, scene, node } : undefined;
  };

  const selection = (): string[] => {
    const out: string[] = [];
    for (const target of liveTargets()) {
      const scene = scenes.get(target);
      if (!scene) continue;
      for (const node of scene.getSelection()) {
        if (scene.get(node)) out.push(markIdOf(target, node));
      }
    }
    return out;
  };

  return {
    project,
    marksOn,
    placedOn,
    all: () => liveTargets().flatMap(marksOn),
    liveTargets,
    nodeOf,
    selection,
  };
}
