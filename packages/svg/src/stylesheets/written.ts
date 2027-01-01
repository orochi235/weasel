/** Declarations as a sheet's source writes them, for the blocks whose text the CSSOM no longer gives back. */
import { createPart } from '@weasel-js/registry';
import { stripComments } from './cssScan';
import { closeOf, closerOf, isDelim, tokenAt } from './cssTokens';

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

/** A linked or imported sheet's source: the one request for it, and its text once that lands. */
const linkedOf = createPart((_sheet: CSSStyleSheet): { text: string | null; request: Promise<void> | null } => ({ text: null, request: null }));

async function fetchSource(sheet: CSSStyleSheet, href: string): Promise<void> {
  try {
    // A dev server answers a stylesheet's address with a script module unless asked for css.
    const got = await fetch(href, { headers: { Accept: 'text/css' } });
    if (got.ok) linkedOf(sheet).text = await got.text();
  } catch {
    // Offline, or refused: the CSSOM's text stands.
  }
}

/**
 * Reads the source of every linked and imported sheet under `sheets`, so a later {@link writtenBlock} has it. Each sheet
 * is asked for once; one that cannot be read is left to the CSSOM.
 */
export async function readLinkedSources(sheets: Iterable<CSSStyleSheet>): Promise<void> {
  const requests: Promise<void>[] = [];
  const collect = (sheet: CSSStyleSheet) => {
    if (sheet.href) requests.push((linkedOf(sheet).request ??= fetchSource(sheet, sheet.href)));
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      // A cross-origin sheet refuses to be read.
      return;
    }
    for (const rule of Array.from(rules)) if (isImport(rule) && rule.styleSheet) collect(rule.styleSheet);
  };
  for (const sheet of sheets) collect(sheet);
  await Promise.all(requests);
}

const sourceOf = (sheet: CSSStyleSheet): string | null =>
  linkedOf(sheet).text ?? (sheet.ownerNode?.nodeName.toLowerCase() === 'style' ? sheet.ownerNode.textContent : null);

const isImport = (rule: CSSRule): rule is CSSImportRule => typeof CSSImportRule !== 'undefined' && rule instanceof CSSImportRule;
const childrenOf = (rule: CSSRule) => (rule as Partial<CSSGroupingRule>).cssRules;

type Styled = CSSRule & { readonly style?: CSSStyleDeclaration; readonly selectorText?: string };

/** A rule's counterpart in the marked copy of its sheet, and once it has been read, its text as written. */
interface Twin {
  readonly rule: Styled;
  text: string | null;
}

interface SheetReading {
  readonly twins: ReadonlyMap<CSSRule, Twin>;
  readonly written: readonly string[];
}

function readSheet(sheet: CSSStyleSheet, source: string): SheetReading {
  const twins = new Map<CSSRule, Twin>();
  const pair = (rules: CSSRuleList, copies: CSSRuleList) => {
    // A constructed sheet drops its `@import`s.
    Array.from(rules).filter((r) => !isImport(r)).forEach((rule, i) => {
      const copy = copies[i];
      if (!copy) return;
      twins.set(rule, { rule: copy, text: null });
      const [inner, innerCopies] = [childrenOf(rule), childrenOf(copy)];
      if (inner && innerCopies) pair(inner, innerCopies);
    });
  };
  const { marked, written } = markDeclarations(source);
  const copy = new CSSStyleSheet();
  copy.replaceSync(marked);
  pair(sheet.cssRules, copy.cssRules);
  return { twins, written };
}

const readingOf = createPart((_sheet: CSSStyleSheet): { current: SheetReading | null } => ({ current: null }));

/**
 * A rule's own declarations as its sheet's source writes them, for where the CSSOM has lost some: once a longhand
 * overrides part of a `var()` shorthand in the same block, a browser gives no text for the rest. The source is a
 * `<style>`'s own text, or what {@link readLinkedSources} fetched. Null where there is none to read (a constructed sheet,
 * or a linked one not fetched) or the block no longer matches it, as after a script rewrote it.
 */
export function writtenBlock(rule: CSSRule): string | null {
  const { style, selectorText } = rule as Styled;
  const sheet = rule.parentStyleSheet;
  if (!style || !sheet) return null;
  const reading = readingOf(sheet);
  if (!reading.current) {
    const source = sourceOf(sheet);
    if (!source) return null;
    reading.current = readSheet(sheet, source);
  }
  const { twins, written } = reading.current;
  const twin = twins.get(rule);
  if (!twin?.rule.style || twin.rule.selectorText !== selectorText) return null;
  const copy = twin.rule.style;
  if (twin.text === null) {
    const marks = Array.from(copy).filter((p) => p.startsWith(MARK));
    twin.text = marks.map((p) => written[Number(p.slice(MARK.length))]!).join(';');
    for (const p of marks) copy.removeProperty(p);
  }
  return copy.cssText === style.cssText ? twin.text : null;
}
