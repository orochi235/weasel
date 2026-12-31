import type { CanvasExtensionApi } from '@weasel-js/core';
import { createLoupeAimActions } from '@weasel-js/loupe';
import type { Action } from '@weasel-js/routing';
import type { Hud } from '../hud';
import type { PressEdges } from '../openPresses';
import type { LensInput } from './aimInput';
import { createHolds, createPart } from '@weasel-js/registry';

/** The loupes built on each HUD, as what its contribution drives. */
const loupesOf = createPart((_hud: Hud) => createHolds<LensInput>());

/** Runs `fn` on each loupe on `hud`. */
function drive(hud: Hud | undefined, fn: (input: LensInput) => void): void {
  for (const input of hud ? loupesOf(hud).keys() : []) fn(input);
}

/** The HUD attached to each surface, by {@link surfaceKey}. */
const hudBySurface = new WeakMap<object, Hud>();

/** List `input` among `hud`'s loupes; returns the unlisting. */
export function registerLoupe(hud: Hud, input: LensInput): () => void {
  return loupesOf(hud).hold(input);
}

/** A surface by the element its input comes from, which every handle on it names alike. */
export function surfaceKey(api: Pick<CanvasExtensionApi, 'element' | 'surface'>): object {
  return api.element ?? api.surface ?? api;
}

/** Record `hud` as attached to `api`'s surface; returns the removal. */
export function recordHudOn(api: Pick<CanvasExtensionApi, 'element' | 'surface'>, hud: Hud): () => void {
  const key = surfaceKey(api);
  hudBySurface.set(key, hud);
  return () => { if (hudBySurface.get(key) === hud) hudBySurface.delete(key); };
}

/** Hands the edges of each press on `api`'s element to the loupes on `hud`, or, without one, on the HUD attached there. */
export function loupePressEdges(hud: Hud | undefined, api: Pick<CanvasExtensionApi, 'element' | 'surface'>): PressEdges {
  const each = (fn: (input: LensInput) => void) => drive(hud ?? hudBySurface.get(surfaceKey(api)), fn);
  return {
    down(e) {
      if (!api.element || !e.composedPath().includes(api.element)) return;
      each((input) => input.press(e.clientX, e.clientY, e.pointerId, e.pointerType === 'touch'));
    },
    routed: () => each((input) => input.routed()),
    ended: (pointerId) => each((input) => input.release(pointerId)),
  };
}

/** Whether client point (`x`, `y`) is inside `surface`, an element's rect; a key that is no element holds none. */
function holds(surface: object, x: number, y: number): boolean {
  if (!('getBoundingClientRect' in surface) || typeof surface.getBoundingClientRect !== 'function') return false;
  const r = (surface as Element).getBoundingClientRect();
  return x >= r.left && x < r.right && y >= r.top && y < r.bottom;
}

/**
 * `loupe.aim` and `loupe.leave` for the HUD's contribution, driving the loupes on `hud`. A contribution built without
 * one drives the HUD attached to the dispatch surface. Calls without a surface use the aim point and retain
 * the last surface during a press.
 */
export function loupeAimActions(hud: Hud | undefined, surfaces: ReadonlySet<object>): Action[] {
  let aimedOn: object | null = null;
  const aimAt = (clientX: number, clientY: number, held: boolean, surface?: HTMLElement): void => {
    if (hud) { drive(hud, (input) => input.aimAt(clientX, clientY, held)); return; }
    if (surface && !surfaces.has(surface)) return;
    const kept = held && aimedOn !== null && surfaces.has(aimedOn) ? aimedOn : null;
    const only = surfaces.size === 1 ? surfaces.values().next().value ?? null : null;
    const over = surface ?? kept ?? only ?? [...surfaces].find((s) => holds(s, clientX, clientY)) ?? null;
    if (aimedOn !== null && aimedOn !== over) drive(hudBySurface.get(aimedOn), (input) => input.leave());
    aimedOn = over;
    if (over !== null) drive(hudBySurface.get(over), (input) => input.aimAt(clientX, clientY, held));
  };
  const leave = (surface?: HTMLElement): void => {
    if (hud) { drive(hud, (input) => input.leave()); return; }
    if (aimedOn === null || (surface && surface !== aimedOn)) return;
    const previous = aimedOn;
    aimedOn = null;
    drive(hudBySurface.get(previous), (input) => input.leave());
  };
  const [aimAction, leaveAction] = createLoupeAimActions({ aimAt, leave });
  return [aimAction, leaveAction];
}
