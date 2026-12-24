import type { CssVarReport } from '../protocol/messages';
import { type Overrides, resolveCssVars, scanCssVars } from './cssVars';

/** A running report of the custom properties `scanCssVars` finds. */
export interface CssVarsWatch {
  /** Scans now, and reports the result if it changed. */
  scan(): void;
  /** Reports the last report's vars again once overrides on `names` have changed any of them, every value re-resolved:
   *  a var defined through one changes with it. */
  revise(names: readonly string[]): void;
  dispose(): void;
}

const VARS_SETTLE_MS = 100;

/**
 * Reports what `scanCssVars` finds whenever it changes: on `scan`, and once mutations under `under` or resizes of the
 * viewport settle, except the overrides' own mutations. Values resolve on `root`, as `scanCssVars` resolves them. Every attribute is watched, not just style
 * and class: a stylesheet can select on any of them, `[data-wzl-mode]` included.
 */
export function watchCssVars(
  doc: Document,
  overrides: Overrides,
  report: (vars: CssVarReport[]) => void,
  { under, root = doc.documentElement }: { under: Node; root?: Element },
): CssVarsWatch {
  let last: CssVarReport[] | null = null;
  let reported: string | null = null;
  const publish = (vars: CssVarReport[]) => {
    last = vars;
    const key = JSON.stringify(vars);
    if (key === reported) return;
    reported = key;
    report(vars);
  };
  const scan = () => publish(scanCssVars(doc, overrides.has, root));
  const ownMutation = (record: MutationRecord) => {
    if (overrides.owns(record.target)) return true;
    const nodes = [...record.addedNodes, ...record.removedNodes];
    return record.type === 'childList' && nodes.length > 0 && nodes.every(overrides.owns);
  };
  let settle: ReturnType<typeof setTimeout> | undefined;
  const rescanSoon = () => {
    clearTimeout(settle);
    settle = setTimeout(scan, VARS_SETTLE_MS);
  };
  const mutations =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver((records) => {
          if (!records.every(ownMutation)) rescanSoon();
        });
  mutations?.observe(under, { subtree: true, childList: true, characterData: true, attributes: true });
  // A media query can change a custom property's value with no mutation at all.
  const view = doc.defaultView;
  const stylesheetLoaded = (event: Event) => {
    const link = event.target as HTMLLinkElement | null;
    if (link?.localName === 'link' && link.relList.contains('stylesheet')) rescanSoon();
  };
  doc.addEventListener('load', stylesheetLoaded, true);
  view?.addEventListener('resize', rescanSoon);
  return {
    scan,
    revise(names) {
      if (!last?.some((v) => names.includes(v.name))) return;
      const values = resolveCssVars(
        doc,
        last.map((v) => v.name),
        root,
      );
      publish(last.map((v) => ({ ...v, value: values.get(v.name) ?? '', overridden: overrides.has(v.name) })));
    },
    dispose() {
      mutations?.disconnect();
      doc.removeEventListener('load', stylesheetLoaded, true);
      view?.removeEventListener('resize', rescanSoon);
      clearTimeout(settle);
    },
  };
}
