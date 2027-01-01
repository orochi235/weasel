import { createPart } from '@weasel-js/registry';
import type { CursorSinkTarget } from './cursorSink';

/** How many CSS strings a sink remembers an element's verdict on. The hover pump writes on every move, mostly the
 *  same few strings; a brush resized continuously bakes a new one each step. */
const VERDICTS = 64;

export type StyleTarget = NonNullable<ReturnType<CursorSinkTarget['element']>>;
type TargetWithDocument = StyleTarget & { readonly ownerDocument?: ProbeDocument | null };
type Style = StyleTarget['style'];
type Declaration = { readonly css: string; readonly priority: string };
/** A `cursor` value to assign, and the declaration an element reads back for it. */
export type Taken = { readonly css: string; readonly wrote: Declaration };

/** The value that clears a cursor. */
export const NONE: Taken = { css: '', wrote: { css: '', priority: '' } };

/** Whether a later write has started since this one did. */
type Stale = () => boolean;

/** The part of a `Document` the probe needs, by shape: the package typechecks without the DOM's types. */
interface ProbeDocument {
  createElementNS(namespace: 'http://www.w3.org/1999/xhtml', name: 'div'): StyleTarget;
}

/** A detached style from each document answers without notifying observers of the target. */
const probeOf = createPart((doc: ProbeDocument): Style =>
  doc.createElementNS('http://www.w3.org/1999/xhtml', 'div').style);

/** Per probe, whether a style is one of the platform's own, which the probe can answer for, rather than an adapter's. */
const platformTestOf = createPart((probe: Style) => createPart((style: Style): boolean => {
  const priority = probe.getPropertyPriority;
  try {
    return priority !== undefined && typeof priority.call(style, 'cursor') === 'string';
  } catch {
    return false;
  }
}));

function askedOf(style: Style, doc: ProbeDocument | null | undefined): Style {
  if (!doc) return style;
  const probe = probeOf(doc);
  return platformTestOf(probe)(style) ? probe : style;
}

export function answererOf(style: Style, target: TargetWithDocument | null | undefined): Style {
  return askedOf(style, target?.ownerDocument);
}

const read = (style: Style): Declaration => ({
  css: style.cursor,
  priority: style.getPropertyPriority?.('cursor') ?? '',
});
const matches = (a: Declaration, b: Declaration): boolean => a.css === b.css && a.priority === b.priority;
const restore = (style: Style, to: Declaration): void => {
  if (to.priority && style.setProperty) style.setProperty('cursor', to.css, to.priority);
  else style.cursor = to.css;
};

/** The declarations a setter can still store after a nested sink write returns. */
function styleAssignments() {
  interface Pending {
    style: Style;
    wrote: Declaration;
    prior: Declaration;
    latest: Taken | undefined;
  }
  const pending: Pending[] = [];
  const assign = (style: Style, css: string, wrote: Declaration, skipUnchanged = false): void => {
    const prior = read(style);
    let depth = pending.length - 1;
    while (depth >= 0 && pending[depth]!.style !== style) depth--;
    const parent = pending[depth];
    if (parent) parent.latest = { css, wrote };
    if (skipUnchanged && matches(prior, wrote)) return;
    const entry: Pending = { style, wrote, prior, latest: undefined };
    pending.push(entry);
    try {
      if (skipUnchanged) restore(style, wrote);
      else style.cursor = css;
    } finally {
      pending.pop();
    }
    const latest = entry.latest;
    if (latest) {
      if (matches(read(style), wrote) && !matches(wrote, latest.wrote)) {
        assign(style, latest.css, latest.wrote, latest.css === latest.wrote.css);
      } else if (parent) parent.latest = latest;
    }
  };
  return {
    assign,
    restore: (style: Style, to: Declaration): void => assign(style, to.css, to, true),
    beforeStore: (): boolean => {
      const entry = pending.at(-1);
      return entry !== undefined && !matches(entry.wrote, entry.prior) && matches(read(entry.style), entry.prior);
    },
  };
}

/**
 * What elements read back for a CSS string, or null for one they refuse. An adapter is asked by trying the string on
 * it, which can run host code that writes the sink again, so a question can be left open partway. A write that asks the
 * same one takes it over, and any other puts back what the element held first.
 */
function cursorQuestions(assignments: ReturnType<typeof styleAssignments>) {
  const answersOf = createPart<Style, Map<string, Declaration | null>>(() => new Map());
  /** The open question, what the element held before it, and how often the string has been assigned. */
  let open: { readonly el: Style; readonly css: string; before: Declaration; tries: number } | null = null;

  const close = (): void => {
    if (!open) return;
    const { el, before, tries } = open;
    open = null;
    const current = read(el);
    assignments.restore(el, tries === 0 && current.css !== '' ? current : before);
  };

  return {
    /** Puts back what an open question tried, so what the element holds can be read. */
    close,
    /** What `el` reads back for `css`, null when it refuses it, or undefined when a later write began while it was
     *  asked. A refused assignment and an unchanged value look alike, so the value is cleared first. Each element's
     *  answers are its own; with no element, every value is taken. */
    ask(on: Style | undefined, css: string, stale: Stale): Declaration | null | undefined {
      if (!on) return { css, priority: '' };
      const answers = answersOf(on);
      const known = answers.get(css);
      if (known !== undefined) return known;
      let question = open;
      const takenOver = question?.el === on && question.css === css;
      if (!question || !takenOver) {
        close();
        if (stale()) return undefined;
        question = open = { el: on, css, before: read(on), tries: 0 };
        assignments.assign(on, '', NONE.wrote);
        if (stale()) return undefined;
        const cleared = read(on);
        if (cleared.css !== '') question.before = cleared;
      }
      // Taken over from inside an assignment, a value means it was taken. An empty one is tried once more, in case the
      // host cleared it, and then stands: an adapter that reports a refused assignment too would ask without end.
      if (question.tries === 0 || (takenOver && question.tries === 1 && on.cursor === '')) {
        question.tries++;
        assignments.assign(on, css, { css, priority: '' });
        if (stale()) return undefined;
      }
      const wrote = read(on);
      const answer = wrote.css === '' ? null : wrote;
      if (answers.size >= VERDICTS) answers.delete(answers.keys().next().value!);
      answers.set(css, answer);
      close();
      return stale() ? undefined : answer;
    },
  };
}

/**
 * The one code that touches an element's `cursor` style. Any assignment there can run host code at once (a custom
 * element observing its `style` attribute, an adapter's setter) that writes the sink again, so each write runs under
 * a generation: `begin` starts one, and every step after an assignment stops once a later one has begun.
 */
export function elementWriter() {
  let writes = 0;
  /** The element the sink last wrote, what it showed before, and the declaration the sink wrote there. `running` while
   *  that assignment is, so host code it runs can tell. */
  let written: { el: Style; prior: Declaration; wrote: Declaration; running: boolean } | null = null;
  const assignments = styleAssignments();
  const questions = cursorQuestions(assignments);

  const giveBack = (): void => {
    if (!written) return;
    const { el, prior, wrote, running } = written;
    written = null;
    const current = read(el);
    if (matches(current, wrote) || running) {
      assignments.restore(el, matches(current, wrote) || matches(current, prior) ? prior : current);
    }
  };

  return {
    /** Starts a write, and answers whether a later one has started since. */
    begin(): Stale {
      const write = ++writes;
      return () => write !== writes;
    },
    ask: questions.ask,
    beforeStore: assignments.beforeStore,
    /** Shows `taken` on `el`, or gives the element back what it showed before the sink wrote there for null. An element
     *  the sink wrote before and no longer answers is given back too. */
    show(el: Style | undefined, taken: Taken | null, stale: Stale): void {
      questions.close();
      if (stale()) return;
      if (written && written.el !== el) {
        giveBack();
        if (stale()) return;
      }
      if (!el) return;
      if (!taken) {
        giveBack();
        return;
      }
      const { css, wrote } = taken;
      const current = read(el);
      const ours = written !== null && (matches(current, written.wrote) ||
        (written.running && matches(current, written.prior)));
      // The assignment this one is nested in already shows it; an observer told of every assignment would nest forever.
      if (ours && written!.running && matches(wrote, written!.wrote)) return;
      // Other code wrote over the sink's cursor since: that is what to put back now. `wrote` is what the element was
      // seen to read back, not what it reads after this assignment, which host code may have replaced by then.
      const writing = { el, prior: ours ? written!.prior : current, wrote, running: true };
      written = writing;
      try {
        assignments.assign(el, css, wrote);
      } finally {
        writing.running = false;
      }
    },
  };
}
