import { useContext, useId, useLayoutEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import type { IconRef } from '@weasel-js/icons';
import { useIconRegistry } from '@weasel-js/icons/react';
import { legendIconIn } from './legendIcons';
import { measureLegend, samePick, type LegendPick } from './legendMeasure';
import { KeyBankContext } from './keyBankContext';
import { clampScale, KEY_SPELLINGS, spellingsOf } from './legendFit';

interface Fit extends LegendPick {
  for: string;
}

const NOOP = () => () => {};

/**
 * Joins a key to the scale stage of its nearest `KeyBank`, never a generic fit
 * scope's, which picks the spelling it prints and the scale it shares. Returns
 * the label to print, the icon it draws as, whether the key is banked, and the key's own scale when
 * its spelling is a two-line one. Only a `fixed` key — one whose box its layout
 * sizes — is fitted: a key sized by its legend has no room of its own to fit,
 * so it prints its first spelling at the bank's scale. Outside a bank nothing
 * is measured. A legend written on two lines prints on two lines whether or
 * not it is measured. `look` names whatever of the key's own sets its type,
 * so a change to it measures the key again though its box stays the same;
 * `probe`, which a `measured` key draws, resizes with the type it inherits.
 */
export function useLegendFit(
  ref: RefObject<HTMLElement | null>,
  probe: RefObject<HTMLElement | null>,
  label: string,
  { wrap: wrapOverride, look, fixed }: { wrap: boolean | undefined; look: string; fixed: boolean },
): { label: string; icon: IconRef | undefined; banked: boolean; measured: boolean; forms: readonly string[]; wrapped: boolean; scale?: number } {
  const bank = useContext(KeyBankContext);
  const scale = bank?.scale ?? null;
  const id = useId();
  const [fit, setFit] = useState<Fit | null>(null);
  const wrap = wrapOverride ?? bank?.wrap ?? false;
  const spellings = bank?.spellings ?? KEY_SPELLINGS;
  const forms = bank ? spellingsOf(label, spellings) : [label];
  const registry = useIconRegistry();
  const readDrawn = () => forms.map((form) => Number(!!legendIconIn(registry, form))).join('');
  // Which spellings draw as icons, one digit each, so an icon table that comes or goes measures the key again.
  const drawn = useSyncExternalStore(registry ? registry.subscribe : NOOP, readDrawn, readDrawn);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `look` and `drawn` signal that the type or its icons changed; the measurement reads both itself
  useLayoutEffect(() => {
    const kbd = ref.current;
    const container = probe.current;
    if (!scale || !kbd) return;
    const probes = container ? Array.from(container.querySelectorAll<HTMLElement>('[data-legend]')) : [];
    scale.join(id, {
      el: kbd,
      probes,
      wholePx: true,
      measure: () => fixed && container
        ? measureLegend(kbd, probes, { wrap, minScale: scale.min, isIcon: (form) => !!legendIconIn(registry, form) })
        : null,
      onFit: (pick) => setFit({ ...pick, for: label }),
      same: samePick,
    });
    return () => scale.leave(id);
  }, [ref, probe, scale, id, label, wrap, spellings, look, fixed, registry, drawn]);

  const banked = !!scale;
  const measured = banked && fixed;
  const layout = { banked, measured, forms };
  // The key's options may have changed since `fit` was measured, with nothing to measure it again while it is hidden.
  const allowed = fit?.for === label && forms.includes(fit.label) && (wrap || fit.label === label || !fit.label.includes('\n'));
  if (!scale || !fixed || !fit || !allowed) return { label, icon: legendIconIn(registry, label), ...layout, wrapped: label.includes('\n') };
  const printed = { label: fit.label, icon: legendIconIn(registry, fit.label), ...layout };
  return fit.shared
    ? { ...printed, wrapped: false }
    : { ...printed, wrapped: true, scale: clampScale(fit.scale, scale.min) };
}
