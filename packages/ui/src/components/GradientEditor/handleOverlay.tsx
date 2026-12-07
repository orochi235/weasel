import { createContext, useContext, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode } from 'react';
import { useHandleDrag } from '@weasel-js/routing/react';
import { isPrimaryPress } from '@weasel-js/gestures';
import { arrowMove } from '@weasel-js/quantity';
import { useLatest } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import { useEditDraft, type EditCallbacks } from '../../useEditDraft';
import { ARROW_KEYSHORTCUTS } from '../../handles';
import { useControlHold, type ControlHold } from '../Disabled/controlHold';
import type { HoldProps } from '../Disabled';
import s from './handleOverlay.module.css';

/** The pieces every paint-geometry overlay draws with — `GradientHandles`
 *  and `MeshHandles` — kept here so the two drag, step and look alike. */

/** A point in the overlay's own pixels. */
export interface OverlayPoint {
  x: number;
  y: number;
}

/** Which half of a gesture an edit belongs to: a live preview, or the one
 *  write that ends it. */
export type EditPhase = 'input' | 'commit';

/** One point's gesture within an overlay's edit, from {@link EditSession.begin}. */
export interface PointEdit {
  readonly group: EditGroup;
}

/** The edit that gestures overlapping in time share: the value before the first began, whether any of them previewed,
 *  the gestures still under way, and the value the last one to finish left. */
interface EditGroup {
  from: unknown;
  sent: boolean;
  members: Set<PointEdit>;
  left: { value: unknown } | null;
}

/** What an overlay's points report about their gestures: one starting, one ending without a commit, and one canceled.
 *  Gestures that overlap, such as two fingers on two points, are one edit, so a cancel by either puts back the value
 *  from before both. */
export interface EditSession {
  begin: () => PointEdit;
  /** A press released without a commit: the last gesture of an edit that previewed anything puts it back and
   *  cancels, unless another gesture of the edit committed. */
  end: (edit: PointEdit) => void;
  /** An edit that sent anything to `onInput` sends it the value it began from, then cancels; every gesture in it
   *  is over. */
  cancel: (edit: PointEdit) => void;
  /** Runs `act`, whose emits belong to `edit`: those of a gesture whose edit was canceled are dropped. */
  within: (edit: PointEdit, act: () => void) => void;
  /** Whether a drag on any of the overlay's points is under way. */
  active: () => boolean;
  /** Ends the edit under way with no commit and nothing put back, as when the value it edits was replaced under it;
   *  if it sent anything to `onInput`, `onCancel` follows. Its gestures' later emits are dropped. */
  abandon: () => void;
}

const NO_EDIT: PointEdit = { group: { from: undefined, sent: false, members: new Set(), left: null } };
const NO_SESSION: EditSession = {
  begin: () => NO_EDIT, end: () => {}, cancel: () => {}, within: (_, act) => act(), active: () => false, abandon: () => {},
};
const SessionContext = createContext<EditSession>(NO_SESSION);
/** The overlay's hold, which every point it draws answers to. */
const HoldContext = createContext<ControlHold | null>(null);

/**
 * The edit protocol an overlay runs over its whole value: the draft a commit-only caller sees, a commit that
 * changed nothing dropped, and a canceled drag sent back to the value it began from rather than one rebuilt
 * from the handle's pixels. An edit that previewed something and then changed nothing ends as a cancel, so a caller
 * that opened something on `onInput` hears it close.
 */
export function useOverlayEdit<V>(value: V, cb: EditCallbacks<V>): {
  shown: V;
  emit: (next: V, phase: EditPhase) => void;
  session: EditSession;
} {
  const { shown, onInput, onChange, onCancel } = useEditDraft(value, cb);
  const valueRef = useLatest(value);
  const open = useRef<EditGroup | null>(null);
  // The gesture whose emits are being run, set by `within`.
  const acting = useRef<PointEdit | null>(null);
  const live = (edit: PointEdit): boolean => edit.group === open.current;
  const restore = (group: EditGroup): void => {
    if (group.sent) onInput(group.from as V);
    onCancel();
  };
  /** Ends `group`, the last of its gestures over: what one of them committed is the edit's result. */
  const finish = (group: EditGroup, next: { value: unknown } | null): void => {
    open.current = null;
    if (next && !deepEqual(next.value, group.from)) onChange(next.value as V);
    else if (group.sent) restore(group);
  };
  const emit = (next: V, phase: EditPhase): void => {
    const edit = acting.current;
    if (!edit) {
      if (phase === 'input') onInput(next);
      else if (!deepEqual(next, valueRef.current)) onChange(next);
      return;
    }
    if (!live(edit)) return;
    const group = edit.group;
    if (phase === 'input') {
      group.sent = true;
      onInput(next);
      return;
    }
    group.members.delete(edit);
    group.left = { value: next };
    if (group.members.size > 0) {
      // Another gesture of the edit is under way: this one's result is a preview until the last one ends.
      group.sent = true;
      onInput(next);
    } else finish(group, group.left);
  };
  const session: EditSession = {
    begin: () => {
      open.current ??= { from: valueRef.current, sent: false, members: new Set(), left: null };
      const edit: PointEdit = { group: open.current };
      open.current.members.add(edit);
      return edit;
    },
    end: (edit) => {
      if (!live(edit)) return;
      edit.group.members.delete(edit);
      if (edit.group.members.size === 0) finish(edit.group, edit.group.left);
    },
    cancel: (edit) => {
      if (!live(edit)) return;
      open.current = null;
      restore(edit.group);
    },
    within: (edit, act) => {
      const was = acting.current;
      acting.current = edit;
      try {
        act();
      } finally {
        acting.current = was;
      }
    },
    active: () => open.current !== null,
    abandon: () => {
      const group = open.current;
      if (!group) return;
      open.current = null;
      if (group.sent) onCancel();
    },
  };
  return { shown, emit, session };
}

/** The SVG overlay itself: covers its container, passes pointer input
 *  through everywhere but the handles. Held disabled or read-only, by `hold` or a scope, its points move nothing. */
export function HandleOverlay(props: {
  width: number;
  height: number;
  className?: string;
  /** From {@link useOverlayEdit}: where the overlay's points report a drag starting and one canceled. */
  session: EditSession;
  hold?: HoldProps;
  children: ReactNode;
}): ReactElement {
  const hold = useControlHold(props.hold ?? {}, { readonlyRole: false });
  return hold.wrap(
    <svg
      className={[s.overlay, props.className].filter(Boolean).join(' ')}
      width={props.width}
      height={props.height}
      data-held={hold.held}
    >
      <HoldContext.Provider value={hold}>
        <SessionContext.Provider value={props.session}>{props.children}</SessionContext.Provider>
      </HoldContext.Provider>
    </svg>,
  );
}

export function Guide(props: { x1: number; y1: number; x2: number; y2: number }): ReactElement {
  return <line className={s.guide} {...props} />;
}

/** A cubic Bézier edge through four overlay-space points. */
export function Edge({ points }: { points: readonly [OverlayPoint, OverlayPoint, OverlayPoint, OverlayPoint] }): ReactElement {
  const [a, b, c, d] = points;
  return <path className={s.edge} d={`M${a.x} ${a.y}C${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`} />;
}

/**
 * One draggable point. `onDrag` receives overlay pixels: where the point
 * goes, which trails the pointer by wherever on the handle it was grabbed. A
 * press that never moved writes nothing, and a canceled gesture (Escape, a lost pointer) is reported to the
 * overlay's session. An arrow key moves the point one step, or with `axis` one step along it: Up and Right
 * toward `axis`, Down and Left away.
 */
export function DragPoint({
  at,
  label,
  radius,
  variant = 'handle',
  axis,
  onDrag: onPointDrag,
}: {
  at: OverlayPoint;
  label: string;
  radius: number;
  /** `control` draws the inverted style a secondary point wears. */
  variant?: 'handle' | 'control';
  /** A unit direction in overlay pixels: the point carries one value, which the arrow keys step along it. */
  axis?: OverlayPoint;
  onDrag: (p: OverlayPoint, phase: EditPhase) => void;
}): ReactElement {
  const hold = useContext(HoldContext);
  const session = useContext(SessionContext);
  const onDrag = hold ? hold.gate(onPointDrag) : onPointDrag;
  // The edit this point's drag opened, kept from its press: a held point opens none, and a hold arriving mid-drag
  // cancels it.
  const pressed = useRef<PointEdit | null>(null);
  const refuses = hold?.refuses ?? false;
  useEffect(() => {
    if (!refuses || !pressed.current) return;
    session.cancel(pressed.current);
    pressed.current = null;
  }, [refuses, session]);
  const step = (p: OverlayPoint, phase: EditPhase): void => {
    const edit = pressed.current;
    if (!edit) return;
    if (phase === 'commit') pressed.current = null;
    session.within(edit, () => onDrag(p, phase));
  };
  // Where on the handle the press landed, so the point keeps that offset from the pointer.
  const grab = useRef<OverlayPoint>({ x: 0, y: 0 });
  const held = (p: OverlayPoint): OverlayPoint => ({ x: p.x - grab.current.x, y: p.y - grab.current.y });
  const drag = useHandleDrag<SVGCircleElement>({
    onStart: (p) => {
      // A held point sends no edit, so it has no edit to begin or cancel either.
      pressed.current = refuses ? null : session.begin();
      grab.current = { x: p.x - at.x, y: p.y - at.y };
    },
    onMove: (p) => {
      step(held(p), 'input');
    },
    onEnd: ({ point, moved }) => {
      if (moved) step(held(point), 'commit');
      else if (pressed.current) {
        session.end(pressed.current);
        pressed.current = null;
      }
    },
    onCancel: () => {
      if (pressed.current) session.cancel(pressed.current);
      pressed.current = null;
    },
  });
  const onPointerDown = (e: ReactPointerEvent<SVGCircleElement>): void => {
    // The drag's preventDefault suppresses the focus a press would give the point, and the arrow keys are on it.
    if (isPrimaryPress(e) && !hold?.unreachable) e.currentTarget.focus();
    drag.onPointerDown(e);
  };
  const onKeyDown = (e: ReactKeyboardEvent<SVGCircleElement>): void => {
    const move = arrowMove(e.key, e.shiftKey);
    if (move === null) return;
    e.preventDefault();
    // A step mid-drag, on this point or another, would commit, and take the drag's start with it, under the
    // pointer's own edit.
    if (session.active() || refuses) return;
    const along = (move.dx - move.dy) * KEY_STEP;
    const next = axis
      ? { x: at.x + axis.x * along, y: at.y + axis.y * along }
      : { x: at.x + move.dx * KEY_STEP, y: at.y + move.dy * KEY_STEP };
    pressed.current = session.begin();
    step(next, 'input');
    step(next, 'commit');
  };
  return (
    <circle
      className={variant === 'control' ? `${s.handle} ${s.control}` : s.handle}
      cx={at.x}
      cy={at.y}
      r={radius}
      // Not `slider`: the handle carries a 2-D position, not one value, so
      // it has no `aria-valuenow` to honor the role's contract with.
      role="button"
      aria-label={label}
      aria-keyshortcuts={ARROW_KEYSHORTCUTS}
      tabIndex={hold ? hold.tabIndex(0) : 0}
      {...hold?.focus}
      onKeyDown={onKeyDown}
      {...drag}
      onPointerDown={onPointerDown}
    />
  );
}

/** One arrow-key step, in overlay pixels. */
const KEY_STEP = 1;
