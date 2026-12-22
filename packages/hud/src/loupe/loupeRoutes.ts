import type { CanvasExtensionApi } from '@weasel-js/core';
import { createLoupeAimActions, type LoupeAimInput } from '@weasel-js/loupe';
import type { Action } from '@weasel-js/core';
import type { Hud } from '../hud';
import { createHolds, createPart } from '@weasel-js/registry';

/** The loupes built on each HUD, as what `loupe.aim` drives. */
const loupesOf = createPart((_hud: Hud) => createHolds<LoupeAimInput>());
/** The HUD attached to each surface, by {@link surfaceKey}. */
const hudBySurface = new WeakMap<object, Hud>();

/** List `input` among `hud`'s loupes; returns the unlisting. */
export function registerLoupe(hud: Hud, input: LoupeAimInput): () => void {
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
  const drive = (on: Hud | undefined, fn: (input: LoupeAimInput) => void): void => {
    for (const input of on ? loupesOf(on).keys() : []) fn(input);
  };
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
