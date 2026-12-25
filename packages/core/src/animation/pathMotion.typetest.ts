// Checked by the typecheck, never run: the default descriptor reads only a box, so any other pose names its own.
import type { FramedRect } from '@weasel-js/geom';
import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import { pathMotion } from './pathMotion';

declare const path: Parameters<typeof pathMotion>[0];
type Circle = { cx: number; cy: number; r: number };
declare const circles: PoseDescriptor<Circle>;
type Tagged = FramedRect & { tag: string };

// A box, or anything that is one, needs no descriptor.
const box = pathMotion(path);
const tagged = pathMotion<Tagged>(path, { orient: true });
// Any other pose names its own.
const circle = pathMotion<Circle>(path, { descriptor: circles });
// @ts-expect-error a circle is not a box, so the default descriptor cannot read it
const unread = pathMotion<Circle>(path);
// @ts-expect-error nor with options that leave the descriptor out
const unreadOpts = pathMotion<Circle>(path, { orient: true });

export { box, tagged, circle, unread, unreadOpts };
