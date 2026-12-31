// Checked by the typecheck, never run: a `ProposedNode` takes every field a scene's `AddNodeSpec` does.
import type { AddNodeSpec, RectPose } from '@weasel-js/core';
import type { NodeId, ProposedNode } from '@weasel-js/routing';

type Data = { label: string };
type Spec = AddNodeSpec<Data, 'main', RectPose> & { id: NodeId };

declare const spec: Spec;
const fromSpec: ProposedNode = spec;

const box = { x: 0, y: 0, width: 10, height: 10 };
const base = { id: 'a', kind: 'group', layer: 'main', pose: box, data: { label: 'a' } } as const;
const literal: ProposedNode = {
  ...base,
  hidden: true,
  clipFromPose: (pose: RectPose) => (pose.width > 0 ? spec.clipFromPose?.(pose) ?? null : null),
  copiesFromPose: (pose: RectPose) => (pose.width > 0 ? [] : null),
  dependsOn: 'children',
  layout: spec.layout,
};

// @ts-expect-error `hidden` is a boolean
const wrongValue: ProposedNode = { ...base, hidden: 'yes' };
// @ts-expect-error a scene node has no such field
const unknownField: ProposedNode = { ...base, hiden: true };

// Every field but the ones `ProposedNode` requires is one a spec states, and none is missing.
type Missing = Exclude<keyof Spec, keyof ProposedNode>;
const none: [Missing] extends [never] ? true : false = true;

void [fromSpec, literal, wrongValue, unknownField, none];
