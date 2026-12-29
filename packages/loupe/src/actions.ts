/**
 * The loupe's bindable interactions, as `Action` descriptors the gesture
 * dispatcher routes: aim at the pointer, pressed or not, and learn when it
 * leaves; hold a key to peek; walk the magnification with the wheel; show
 * or hide the lens and copy the color under it; and, while the eyedropper
 * is on, pick the color under a click. Every painter's
 * lens aims through these, so they agree on when it follows.
 */
import { ANY_MODS, BETWEEN_GESTURES, defineAction, type Action, heldKeySpec } from '@weasel-js/routing';
import type {} from './actionParamSchema';

/** Canonical id of the hold-to-peek action. */
export const LOUPE_PEEK_ID = 'loupe.peek';
/** Canonical id of the wheel-magnify action. */
export const LOUPE_MAGNIFY_ID = 'loupe.magnify';
/** Canonical id of the action that aims the lens at the pointer. */
export const LOUPE_AIM_ID = 'loupe.aim';
/** Canonical id of the action that learns the pointer has left the host. */
export const LOUPE_LEAVE_ID = 'loupe.leave';
/** Canonical id of the eyedropper's click. */
export const LOUPE_PICK_ID = 'loupe.pick';
/** Canonical id of the action that shows or hides the loupe. */
export const LOUPE_TOGGLE_ID = 'loupe.toggle';
/** Canonical id of the action that copies the color under the loupe. */
export const LOUPE_COPY_ID = 'loupe.copy';

/** How fast the wheel walks the magnification. Gentler than the pan-zoom
 *  wheel: the lens' whole range (`LOUPE_FACTOR_MIN` to
 *  `LOUPE_FACTOR_MAX`) is under two orders of magnitude. */
export const LOUPE_WHEEL_RATE = 0.002;

/** What the aim actions do to a live loupe. Every member is read through the
 *  object on each invocation, so one stable instance serves the life of the
 *  registration. */
export interface LoupeAimInput {
  /** The pointer is over the host at this client point; `held` while a button
   *  is down on it. `surface` is the input element when invoked by its dispatcher. */
  aimAt: (clientX: number, clientY: number, held: boolean, surface?: HTMLElement) => void;
  /** The pointer has left the host. `surface` is the input element when known. */
  leave: (surface?: HTMLElement) => void;
}

/** What every loupe action does to a live loupe, read as {@link LoupeAimInput} is. */
export interface LoupeInputApi extends LoupeAimInput {
  /** Whether the lens is up. The wheel belongs to the loupe only while it is;
   *  otherwise `loupe.magnify` declines and the dispatcher falls through to
   *  the trial camera's zoom. */
  shown: () => boolean;
  /** Raise or drop the hold-to-peek flag. */
  setPeeking: (on: boolean) => void;
  /** Multiply the magnification by one wheel notch of `deltaY`. */
  magnifyBy: (deltaY: number) => void;
  /** Whether the eyedropper is on. `loupe.pick` declines while it is not, and
   *  the click goes to whatever else binds it. */
  dropping: () => boolean;
  /** Pick the color at the click's client point, or where the pointer last was when the click carries none: what a
   *  lens shows there, when it is over one, and the host's own pixels otherwise. */
  pickAtPointer: (client?: { x: number; y: number } | null) => void;
}

/** What the eyedropper's click does, read as {@link LoupeAimInput} is. */
export interface LoupePickInput {
  /** Whether the eyedropper is on. `loupe.pick` declines while it is not, and the click goes to whatever else
   *  binds it. */
  dropping: () => boolean;
  /** Pick the color at the click's client point, or wherever the host last saw the pointer when the click carries
   *  none. */
  pick: (client: { x: number; y: number } | null) => void;
}

/** What `loupe.toggle` shows and hides, read as {@link LoupeAimInput} is. */
export interface LoupeToggleInput {
  /** Whether the lens is up. */
  shown: () => boolean;
  /** Raise or drop the lens. */
  setShown: (shown: boolean) => void;
}

/** What `loupe.copy` reads and writes, read as {@link LoupeAimInput} is. */
export interface LoupeCopyInput {
  /** The hex under the aim point, or `null` while the lens reads none; `loupe.copy` declines then. */
  color: () => string | null;
  /** Write `hex` to the clipboard, answering whether it took. Throwing or rejecting, as `navigator.clipboard` does
   *  when refused, says it did not. */
  write: (hex: string) => boolean | Promise<boolean>;
  /** The clipboard refused `hex`: tell the user, and show it so it can be copied by hand. */
  refused?: (hex: string) => void;
}

/**
 * `loupe.toggle`, which shows or hides the lens, bound to `key` between gestures: F2 unless given, and no key for
 * `null`. Chrome drawn from the action registry reads `active` when the action registers, so a host registers a
 * fresh one each time the lens shows or hides.
 */
export function createLoupeToggleAction(input: LoupeToggleInput, key: string | null = 'F2'): Action {
  return {
    id: LOUPE_TOGGLE_ID,
    label: 'Loupe',
    group: 'loupe',
    ...(key === null ? {} : {
      defaultBinding: [{ spec: { kind: 'key', key, phase: BETWEEN_GESTURES }, opts: { id: `${LOUPE_TOGGLE_ID}.key` } }],
    }),
    active: () => input.shown(),
    invoker: { timing: 'immediate', run: () => input.setShown(!input.shown()) },
  };
}

/** Whether the clipboard took `hex`. */
async function wrote(input: LoupeCopyInput, hex: string): Promise<boolean> {
  try {
    return await input.write(hex);
  } catch {
    return false;
  }
}

/**
 * `loupe.copy`, which writes the color under the lens to the clipboard. Enabled while the lens reads a color; as with
 * {@link createLoupeToggleAction}, a host registers a fresh one when that changes.
 */
export function createLoupeCopyAction(input: LoupeCopyInput): Action {
  return {
    id: LOUPE_COPY_ID,
    label: 'Copy loupe color',
    group: 'loupe',
    enabled: () => (input.color() === null ? 'not-applicable' : true),
    invoker: {
      timing: 'immediate',
      run() {
        const hex = input.color();
        if (hex === null) return;
        void wrote(input, hex).then((took) => { if (!took) input.refused?.(hex); });
      },
    },
  };
}

/**
 * The eyedropper's click, `loupe.pick`. Hotkey scope, so while the eyedropper is on a click picks rather than
 * reaching the active tool of the dispatcher it is registered on.
 */
export function createLoupePickAction(input: LoupePickInput): Action {
  return defineAction({
    id: LOUPE_PICK_ID,
    label: 'Pick color (eyedropper)',
    group: 'loupe',
    scope: 'hotkey',
    defaultBinding: [
      { spec: { kind: 'click', mods: ANY_MODS }, opts: { id: `${LOUPE_PICK_ID}.click` } },
    ],
    enabled: () => (input.dropping() ? true : 'not-applicable'),
    invoker: {
      timing: 'immediate',
      run(_deps, params) {
        const { clientX, clientY } = params ?? {};
        input.pick(clientX === undefined || clientY === undefined ? null : { x: clientX, y: clientY });
      },
    },
  });
}

/**
 * The loupe's aim: `loupe.aim` follows the pointer over the host, pressed or
 * not, and `loupe.leave` learns when it goes. Whether a press freezes the aim
 * is the lens's to decide from `held`.
 */
export function createLoupeAimActions(input: LoupeAimInput): readonly [Action, Action] {
  // `held`: the lens keeps following through a drag, which a plain hover
  // stands down for.
  const aim: Action = defineAction({
    id: LOUPE_AIM_ID,
    label: 'Aim (loupe)',
    group: 'loupe',
    requires: ['inputSurface'],
    defaultBinding: [
      {
        spec: { kind: 'hover', held: 'optional', mods: ANY_MODS },
        opts: { id: `${LOUPE_AIM_ID}.hover` },
      },
    ],
    invoker: {
      timing: 'immediate',
      run(deps, params) {
        if (params?.clientX === undefined || params.clientY === undefined) return;
        input.aimAt(params.clientX, params.clientY, params.held === true, deps.inputSurface);
      },
    },
  });

  const leave: Action = {
    id: LOUPE_LEAVE_ID,
    label: 'Put away (loupe)',
    group: 'loupe',
    requires: ['inputSurface'],
    defaultBinding: [
      {
        spec: { kind: 'hover', motion: 'leave', mods: ANY_MODS },
        opts: { id: `${LOUPE_LEAVE_ID}.hover` },
      },
    ],
    invoker: {
      timing: 'immediate',
      run(deps) {
        input.leave(deps.inputSurface);
      },
    },
  };

  return [aim, leave];
}

/**
 * Build the loupe's actions. `peekKey` is a `KeyboardEvent.key`; passing
 * `null` omits `loupe.peek` entirely rather than registering a binding no key
 * can match.
 */
export function createLoupeActions(
  input: LoupeInputApi,
  peekKey: string | null,
): readonly Action[] {
  const magnify: Action = defineAction({
    id: LOUPE_MAGNIFY_ID,
    label: 'Magnify (loupe)',
    group: 'loupe',
    // Hotkey scope, so while the lens is up it outranks the trial camera's
    // wheel zoom on the same dispatcher; while it is down `enabled` declines
    // and the zoom runs.
    scope: 'hotkey',
    // Every modifier optional: the lens claims the wheel whenever it is up,
    // which is what the hand-rolled capture-phase listener did. A bare spec
    // would forbid modifiers and hand Cmd+wheel back to the lab mid-peek.
    defaultBinding: [
      { spec: { kind: 'wheel', mods: ANY_MODS }, opts: { id: `${LOUPE_MAGNIFY_ID}.wheel` } },
    ],
    enabled: () => (input.shown() ? true : 'not-applicable'),
    invoker: {
      timing: 'immediate',
      run(_deps, params) {
        input.magnifyBy(params?.deltaY ?? 0);
      },
    },
  });

  const [aim, leave] = createLoupeAimActions(input);

  const pick = createLoupePickAction({
    dropping: () => input.dropping(),
    pick: (client) => input.pickAtPointer(client),
  });

  if (peekKey === null) return [aim, leave, magnify, pick];

  let peekHolds = 0;
  const peek: Action = {
    id: LOUPE_PEEK_ID,
    label: 'Peek (loupe)',
    group: 'loupe',
    // Hotkey scope: peeking must beat whatever the lab's active tool binds to
    // the same key, the way every other held-key trigger does. `over`: the
    // key peeks the loupe under the pointer, not the one last pressed in.
    scope: 'hotkey',
    defaultBinding: [
      { spec: heldKeySpec(peekKey), opts: { id: `${LOUPE_PEEK_ID}.held`, over: true } },
    ],
    invoker: {
      timing: 'ongoing',
      start() {
        peekHolds++;
        if (peekHolds === 1) input.setPeeking(true);
        return {
          onEnd() {
            peekHolds--;
            if (peekHolds === 0) input.setPeeking(false);
          },
        };
      },
    },
  };
  return [aim, leave, peek, magnify, pick];
}
