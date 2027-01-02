/** A scene node and its data as `documentFromScene`'s readers see them. */
import type { RectPose } from '@weasel-js/core';
import type { DrawnFace } from './markReaders';

/** A scene node as the readers see it. The formats are 2D documents, so its pose is a rect. */
export interface ReadNode {
  id: string;
  kind?: string;
  parent: string | null;
  pose: RectPose;
  data: unknown;
  dependsOn?: readonly string[] | 'children';
}

/** A scene as the readers see it. */
export interface ReadScene {
  get(id: never): ReadNode | undefined;
  childrenOf(id: never): readonly string[];
  roots: readonly string[];
}

export type Paint = { paint?: { color?: unknown }; width?: unknown; dash?: unknown; trim?: unknown; markerStart?: unknown; markerEnd?: unknown };
export type Data = {
  ownFont?: unknown;
  diagram?: Record<string, unknown>; image?: unknown; fill?: Paint; stroke?: Paint; headerFill?: Paint; text?: unknown; bodyRow?: unknown; bodyPort?: unknown; bodyField?: unknown; bodyAside?: unknown; style?: DrawnFace;
};

export const dataOf = (node: ReadNode | undefined): Data => ((node?.data ?? {}) as Data);

/** `value` under `key`, or nothing for one that is unset. */
export const optional = <K extends string, V>(key: K, value: V | undefined): { [P in K]?: V } =>
  (value === undefined ? {} : { [key]: value }) as { [P in K]?: V };
