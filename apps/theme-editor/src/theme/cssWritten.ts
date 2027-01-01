/** Declarations as a sheet's source writes them, for the blocks whose text the CSSOM no longer gives back. */
import { closeOf, closerOf, isDelim, stripComments, tokenAt } from '@weasel-js/svg';

const MARK = '--wzl-written-';

/**
 * `css` with a custom property after each declaration in a block, numbered by its place in `written`, which holds each
 * declaration's text. A browser keeps every one of them, in order, whatever it made of the declaration before it.
 */
export function markDeclarations(css: string): { readonly marked: string; readonly written: readonly string[] } {
  const written: string[] = [];
  let marked = '';
  let copied = 0;
  let depth = 0;
  // Where the statement being read starts, its first token past any space, and whether it is `--name:`, whose value may
  // hold a `{…}` block.
  let start = 0;
  let name: string | null = null;
  let custom = false;
  let colon = false;
  const begin = (at: number) => {
    start = at;
    name = null;
    custom = colon = false;
  };
  const end = (at: number) => {
    if (depth > 0 && colon) {
      marked += `${css.slice(copied, at)};${MARK}${written.length}:0`;
      copied = at;
      written.push(stripComments(css.slice(start, at)).trim());
    }
  };
  for (let t = tokenAt(css, 0); t; ) {
    let next = t.end;
    if (isDelim(t, ';')) {
      end(t.start);
      begin(t.end);
    } else if (isDelim(t, '}')) {
      end(t.start);
      begin(t.end);
      depth = Math.max(0, depth - 1);
    } else if (isDelim(t, '{') && !custom) {
      depth++;
      begin(t.end);
    } else if (t.kind !== 'space' && t.kind !== 'comment') {
      if (closerOf(t)) next = closeOf(css, t.start) ?? css.length;
      if (name === null) name = t.kind === 'ident' ? t.value : '';
      else if (!colon && name !== '' && isDelim(t, ':')) {
        colon = true;
        custom = name.startsWith('--');
      }
    }
    t = tokenAt(css, next);
  }
  end(css.length);
  return { marked: marked + css.slice(copied), written };
}

/** The source of each linked or imported sheet read so far; a `<style>` holds its own. */
const fetched = new WeakMap<CSSStyleSheet, string>();

/** Reads the source of every linked and imported sheet under `sheets`, so a later `writtenIn` has it. One that cannot be
 *  read is left to the CSSOM. */
export async function readLinkedSources(sheets: Iterable<CSSStyleSheet>): Promise<void> {
  const linked: CSSStyleSheet[] = [];
  const collect = (sheet: CSSStyleSheet) => {
    if (sheet.href && !fetched.has(sheet)) linked.push(sheet);
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      // A cross-origin sheet refuses to be read.
      return;
    }
    for (const rule of Array.from(rules)) {
      if (typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule && rule.styleSheet) collect(rule.styleSheet);
    }
  };
  for (const sheet of sheets) collect(sheet);
  await Promise.all(linked.map(async (sheet) => {
    try {
      // A dev server answers a stylesheet's address with a script module unless asked for css.
      const got = await fetch(sheet.href!, { headers: { Accept: 'text/css' } });
      if (got.ok) fetched.set(sheet, await got.text());
    } catch {
      // Offline, or refused: the CSSOM's text stands.
    }
  }));
}

const sourceOf = (sheet: CSSStyleSheet): string | null =>
  fetched.get(sheet) ?? (sheet.ownerNode?.nodeName.toLowerCase() === 'style' ? sheet.ownerNode.textContent : null);

const isImport = (rule: CSSRule) => typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule;
const childrenOf = (rule: CSSRule) => (rule as Partial<CSSGroupingRule>).cssRules;

type Styled = CSSRule & { readonly style?: CSSStyleDeclaration; readonly selectorText?: string };

/**
 * Gives a block's text as its sheet's source writes it, for `sheet`'s own rules. The source is parsed again with its
 * declarations marked, and each rule read from the one at the same place in that copy. Null where the sheet has no source
 * to read (a constructed sheet) or the rule there is not the same one, as after a script rewrote it.
 */
export function writtenIn(sheet: CSSStyleSheet): (rule: CSSRule) => string | null {
  let twins: Map<CSSRule, CSSRule> | null = null;
  let written: readonly string[] = [];
  const pair = (rules: CSSRuleList, copies: CSSRuleList) => {
    // A constructed sheet drops its `@import`s.
    Array.from(rules).filter((r) => !isImport(r)).forEach((rule, i) => {
      const copy = copies[i];
      if (!copy) return;
      twins!.set(rule, copy);
      const [inner, innerCopies] = [childrenOf(rule), childrenOf(copy)];
      if (inner && innerCopies) pair(inner, innerCopies);
    });
  };
  const load = () => {
    twins = new Map();
    const source = sourceOf(sheet);
    if (!source) return;
    const marks = markDeclarations(source);
    written = marks.written;
    const copy = new CSSStyleSheet();
    copy.replaceSync(marks.marked);
    pair(sheet.cssRules, copy.cssRules);
  };
  return (rule) => {
    if (!twins) load();
    const { style, selectorText } = rule as Styled;
    const twin = twins!.get(rule) as Styled | undefined;
    if (!style || !twin?.style || twin.selectorText !== selectorText) return null;
    const marks = Array.from(twin.style).filter((p) => p.startsWith(MARK));
    const text = marks.map((p) => written[Number(p.slice(MARK.length))]!).join(';');
    for (const p of marks) twin.style.removeProperty(p);
    twins!.delete(rule);
    return twin.style.cssText === style.cssText ? text : null;
  };
}
