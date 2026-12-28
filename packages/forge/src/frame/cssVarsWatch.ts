import type { CssVarReport } from '../protocol/messages';
import { watchCssMedia } from './cssMediaWatch';
import { type Overrides, resolveCssVars, scanCssVars, unreferencedTokens } from './cssVars';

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

/** Whether `node` is, or is inside, a CSS variable override style element, this watch's or another trial's. */
const inOverrideStyle = (node: Node): boolean => {
  const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
  return el?.closest('[data-fg-overrides]') != null;
};

/**
 * Reports what `scanCssVars` finds whenever it changes: on `scan`, and once mutations under `under` or in the head, or
 * resizes of the viewport, settle, except override styles' own mutations. Values resolve on `root`, as `scanCssVars`
 * resolves them, and each of `tokens` nothing references is resolved there too. Every attribute is watched, not just
 * style and class: a stylesheet can select on any of them, `[data-wzl-mode]` included. The head is watched because a
 * stylesheet replaced in place there, as regenerated tokens are, changes values with no mutation under `under`.
 */
export function watchCssVars(
  doc: Document,
  overrides: Overrides,
  report: (vars: CssVarReport[]) => void,
  { under, root = doc.documentElement, tokens = [] }: { under: Node; root?: Element; tokens?: readonly string[] },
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
  const scan = () => {
    media.sync();
    overrides.takeReferenceChange();
    publish(scanCssVars(doc, overrides.has, root, tokens, overrides.target(root)));
  };
  const ownMutation = (record: MutationRecord) => {
    if (overrides.owns(record.target) || inOverrideStyle(record.target)) return true;
    const nodes = [...record.addedNodes, ...record.removedNodes];
    return record.type === 'childList' && nodes.length > 0 && nodes.every((node) => overrides.owns(node) || inOverrideStyle(node));
  };
  let settle: ReturnType<typeof setTimeout> | undefined;
  const rescanSoon = () => {
    settle ??= setTimeout(() => {
      settle = undefined;
      scan();
    }, VARS_SETTLE_MS);
  };
  const media = watchCssMedia(doc, rescanSoon);
  const mutations =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver((records) => {
          if (!records.every(ownMutation)) rescanSoon();
        });
  mutations?.observe(under, { subtree: true, childList: true, characterData: true, attributes: true });
  const head = doc.head;
  if (head && !under.contains(head)) mutations?.observe(head, { subtree: true, childList: true, characterData: true, attributes: true });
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
      if (overrides.takeReferenceChange()) {
        scan();
        return;
      }
      if (!last || !names.some((name) => tokens.includes(name) || last!.some((v) => v.name === name))) return;
      const referenced = last.filter((v) => !v.unreferenced);
      const target = overrides.target(root);
      const values = resolveCssVars(
        doc,
        referenced.map((v) => v.name),
        root,
        target,
      );
      const revised = referenced.map((v) => ({ ...v, value: values.get(v.name) ?? '', overridden: overrides.has(v.name) }));
      const extra = unreferencedTokens(doc, tokens, new Set(referenced.map((v) => v.name)), overrides.has, root, target);
      publish([...revised, ...extra].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)));
    },
    dispose() {
      mutations?.disconnect();
      media.dispose();
      doc.removeEventListener('load', stylesheetLoaded, true);
      view?.removeEventListener('resize', rescanSoon);
      clearTimeout(settle);
    },
  };
}
