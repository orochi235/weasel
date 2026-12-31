/**
 * Toggles for what path edit draws over the open path: one action per
 * overlay, each flipping that overlay's chrome rule between `always` and
 * `never` through the `chromeRules` dep.
 */
import { type Action, ActionDisabledReason, type ActionDeps, ALWAYS, type ImmediateInvoker, rulesExclusive } from '@weasel-js/routing';
import { always, never, type ChromeRulesDep } from '@weasel-js/core';
import type { IconRef } from '@weasel-js/icons';
import { PATH_POISE_CHROME_ID } from '../poise/poiseMarks';
import { PATH_COMB_CHROME_ID } from '../comb/comb';
import { PATH_FILLETS_CHROME_ID } from '../fillet/filletWidgets';
import { PATH_DIRECTION_CHROME_ID } from '../pathStructure/directionMarks';
import { icon } from '../icons.gen';

/** The group every overlay toggle sits in, for a bar of them. */
export const PATH_OVERLAYS_GROUP = 'pathOverlays';

/** Whether `chromeId`'s rule leaves it shown. A rule that can pass shows it, and no rule does; one that never passes,
 *  however it is written (`never`, a plain `NEVER`, `never.and(x)`), hides it. */
export function overlayShown(rules: ChromeRulesDep | undefined, chromeId: string): boolean {
  if (rules === undefined) return false;
  const rule = rules.get(chromeId);
  if (rule === undefined) return true;
  return !rulesExclusive(typeof rule === 'function' ? rule.rule : rule, ALWAYS);
}

/** The toggle `pathEdit.show.<name>`, which shows or hides the overlay drawn under `chromeId`. */
export function createOverlayToggleAction(name: string, chromeId: string, label: string, glyph: IconRef): Action & { requires: string[] } {
  const rules = (deps: ActionDeps | undefined) => deps?.chromeRules;
  return {
    id: `pathEdit.show.${name}`,
    label,
    icon: glyph,
    group: PATH_OVERLAYS_GROUP,
    requires: ['chromeRules'],
    invoker: {
      timing: 'immediate',
      run: (deps) => {
        const dep = rules(deps);
        dep?.set(chromeId, overlayShown(dep, chromeId) ? never : always);
      },
    } as ImmediateInvoker,
    active: (deps) => overlayShown(rules(deps), chromeId),
    enabled: (deps) => (rules(deps) ? true : ActionDisabledReason.NotApplicable),
  };
}

/** `pathEdit.show.direction`: the direction arrows and start rings. */
export const showDirectionAction = createOverlayToggleAction('direction', PATH_DIRECTION_CHROME_ID, 'Path direction', icon('pathDirection'));
/** `pathEdit.show.comb`: the curvature comb. */
export const showCombAction = createOverlayToggleAction('comb', PATH_COMB_CHROME_ID, 'Curvature comb', icon('core:fairing'));
/** `pathEdit.show.poise`: the handle poise lines and grips. */
export const showPoiseAction = createOverlayToggleAction('poise', PATH_POISE_CHROME_ID, 'Poise lines', icon('poise'));
/** `pathEdit.show.fillets`: the fillet widgets. */
export const showFilletsAction = createOverlayToggleAction('fillets', PATH_FILLETS_CHROME_ID, 'Fillet widgets', icon('cornerRadius'));
