/**
 * The edits a sequence takes, each a pure function from one `SequenceData` to
 * the next. A no-op returns the data it was given, so a caller can tell
 * nothing changed by identity.
 */
import { effectiveCreates, idleMarks } from './columns';
import type { SeqFragment, SeqStep, SeqTextTarget, SequenceData, StepPlace } from './types';

/** Whether two places are in the same list. */
export const sameList = (a: StepPlace['parent'], b: StepPlace['parent']): boolean =>
  a === b || (a !== null && b !== null && a.fragment === b.fragment && a.section === b.section);

/** Whether two places are one: the same list and index. */
export const samePlace = (a: StepPlace, b: StepPlace): boolean => a.index === b.index && sameList(a.parent, b.parent);

/** Whether `s` carries an id: a message, a note, or a fragment. */
export const hasId = (s: SeqStep): s is Extract<SeqStep, { id: string }> => 'id' in s;

/** The step list `parent` names: the top level, or one section of a fragment anywhere in `steps`. `null` when there is none. */
export function stepListOf(steps: readonly SeqStep[], parent: StepPlace['parent']): readonly SeqStep[] | null {
  if (parent === null) return steps;
  const frag = findStep(steps, parent.fragment);
  return frag?.kind === 'fragment' ? frag.sections[parent.section]?.steps ?? null : null;
}

/** The step with `id`, at any depth. */
export function findStep(steps: readonly SeqStep[], id: string): SeqStep | null {
  for (const s of steps) {
    if (hasId(s) && s.id === id) return s;
    if (s.kind === 'fragment') {
      for (const section of s.sections) {
        const found = findStep(section.steps, id);
        if (found !== null) return found;
      }
    }
  }
  return null;
}

/** Where the step with `id` stands. */
export function placeOf(steps: readonly SeqStep[], id: string, parent: StepPlace['parent'] = null): StepPlace | null {
  for (const [index, s] of steps.entries()) {
    if (hasId(s) && s.id === id) return { parent, index };
    if (s.kind === 'fragment') {
      for (const [k, section] of s.sections.entries()) {
        const found = placeOf(section.steps, id, { fragment: s.id, section: k });
        if (found !== null) return found;
      }
    }
  }
  return null;
}

/** `steps` with every step `fn` maps, fragments' sections included, rebuilt only along changed paths. */
export function mapSteps(steps: readonly SeqStep[], fn: (s: SeqStep) => SeqStep): readonly SeqStep[] {
  let changed = false;
  const out = steps.map((s) => {
    let next = fn(s);
    if (next.kind === 'fragment') {
      const frag = next;
      const sections = frag.sections.map((section) => {
        const inner = mapSteps(section.steps, fn);
        return inner === section.steps ? section : { ...section, steps: inner };
      });
      if (sections.some((sec, k) => sec !== frag.sections[k])) next = { ...frag, sections };
    }
    if (next !== s) changed = true;
    return next;
  });
  return changed ? out : steps;
}

/**
 * `steps` with every step `fn` maps, at any depth, and those it maps to
 * `null` dropped; a fragment is mapped after its sections are. Rebuilt only
 * along changed paths.
 */
export function pruneSteps(steps: readonly SeqStep[], fn: (s: SeqStep) => SeqStep | null): readonly SeqStep[] {
  let changed = false;
  const out: SeqStep[] = [];
  for (const s of steps) {
    let step: SeqStep = s;
    if (s.kind === 'fragment') {
      const sections = s.sections.map((sec) => {
        const inner = pruneSteps(sec.steps, fn);
        return inner === sec.steps ? sec : { ...sec, steps: inner };
      });
      if (sections.some((sec, k) => sec !== s.sections[k])) step = { ...s, sections };
    }
    const next = fn(step);
    if (next !== s) changed = true;
    if (next !== null) out.push(next);
  }
  return changed ? out : steps;
}

/** `steps` with the list at `parent` replaced by `fn` of it. */
export function withList(steps: readonly SeqStep[], parent: StepPlace['parent'], fn: (list: readonly SeqStep[]) => readonly SeqStep[]): readonly SeqStep[] {
  if (parent === null) return fn(steps);
  return mapSteps(steps, (s) => {
    if (s.kind !== 'fragment' || s.id !== parent.fragment) return s;
    const sections = s.sections.map((sec, k) => (k === parent.section ? { ...sec, steps: fn(sec.steps) } : sec));
    return { ...s, sections } satisfies SeqFragment;
  });
}

type MarkKind = 'create' | 'deactivate';

type MarkEffects = Map<SeqStep, boolean[]>;

function markEffects(data: SequenceData, kind: MarkKind): Map<string, MarkEffects> {
  const creates = kind === 'create' ? effectiveCreates(data) : undefined;
  const idle = kind === 'deactivate' ? idleMarks(data) : undefined;
  const lists = new Map<string, MarkEffects>();
  let at = -1;
  const visit = (steps: readonly SeqStep[], key: string) => {
    const effects: MarkEffects = new Map();
    for (const step of steps) {
      at++;
      if (step.kind === 'fragment') {
        step.sections.forEach((section, index) => visit(section.steps, JSON.stringify([step.id, index])));
      } else if (step.kind === kind) {
        const active = creates === undefined ? !idle!.has(at) : creates.get(step.participant) === at;
        const occurrences = effects.get(step);
        if (occurrences === undefined) effects.set(step, [active]);
        else occurrences.push(active);
      }
    }
    if (effects.size > 0) lists.set(key, effects);
  };
  visit(data.steps, '');
  return lists;
}

/** Whether every formerly effective mark still draws, and every new creation draws a head. */
function keepsMarks(before: SequenceData, after: SequenceData, kind: MarkKind): boolean {
  if (before === after) return true;
  const next = markEffects(after, kind);
  const previous = markEffects(before, kind);
  for (const [key, marks] of previous) {
    const now = next.get(key);
    for (const [mark, effects] of marks) {
      if (effects.some((active, at) => active && now?.get(mark)?.[at] !== true)) return false;
    }
  }
  if (kind === 'deactivate') return true;
  for (const [key, marks] of next) {
    const was = previous.get(key);
    for (const [mark, effects] of marks) {
      if (!effects.slice(was?.get(mark)?.length ?? 0).every(Boolean)) return false;
    }
  }
  return true;
}

export function keepingCreates(before: SequenceData, after: SequenceData): SequenceData {
  return keepsMarks(before, after, 'create') ? after : before;
}

function keepingMarks(before: SequenceData, after: SequenceData): SequenceData {
  return keepsMarks(before, after, 'create') && keepsMarks(before, after, 'deactivate') ? after : before;
}

const contains = (step: SeqStep, id: string): boolean =>
  step.kind === 'fragment' && step.sections.some((sec) => sec.steps.some((s) => (hasId(s) && s.id === id) || contains(s, id)));

/** Whether the list `parent` names is inside `step`, where `step` itself cannot go. */
export const isInside = (step: SeqStep, parent: StepPlace['parent']): boolean =>
  parent !== null && step.kind === 'fragment' && (step.id === parent.fragment || contains(step, parent.fragment));

/**
 * The step `id` moved to `to`, whose `index` counts the list as it stands
 * before the move. A fragment cannot move into itself, and nothing changes where
 * the move would leave a participant's `create` below a step that names it.
 */
export function moveStep(data: SequenceData, id: string, to: StepPlace): SequenceData {
  const from = placeOf(data.steps, id);
  const step = findStep(data.steps, id);
  if (from === null || step === null) return data;
  if (isInside(step, to.parent)) return data;
  if (stepListOf(data.steps, to.parent) === null) return data;
  const within = sameList(from.parent, to.parent);
  if (within && (to.index === from.index || to.index === from.index + 1)) return data;
  const removed = withList(data.steps, from.parent, (list) => list.filter((_, i) => i !== from.index));
  const index = within && to.index > from.index ? to.index - 1 : to.index;
  const steps = withList(removed, to.parent, (list) => [...list.slice(0, index), step, ...list.slice(index)]);
  return keepingMarks(data, { ...data, steps });
}

/**
 * `data`, whose participant `id` has just been put where it stands, with the
 * boxes kept side by side: a box spans every column between its ends, so one
 * landing between two members of a box joins it, and a member landing beside
 * none of its box's other members leaves it. A box left empty goes.
 */
export function settleBoxMembership(data: SequenceData, id: string): SequenceData {
  if (data.boxes === undefined || data.boxes.length === 0) return data;
  const at = data.participants.findIndex((p) => p.id === id);
  if (at < 0) return data;
  const boxOf = (pid: string | undefined) => (pid === undefined ? undefined : data.boxes!.find((b) => b.members.includes(pid)));
  const left = boxOf(data.participants[at - 1]?.id);
  const right = boxOf(data.participants[at + 1]?.id);
  const own = boxOf(id);
  const hasOther = data.participants.some((p) => p.id !== id && boxOf(p.id) === own);
  const into = left !== undefined && left === right ? left
    : own !== undefined && (left === own || right === own || !hasOther) ? own
    : undefined;
  if (into === own) return data;
  const boxes = data.boxes.flatMap((b) => {
    if (b === into) return [{ ...b, members: [...b.members, id] }];
    if (b !== own) return [b];
    const members = b.members.filter((m) => m !== id);
    return members.length === 0 ? [] : [{ ...b, members }];
  });
  const { boxes: _boxes, ...rest } = data;
  return boxes.length === 0 ? rest : { ...rest, boxes };
}

/**
 * Participant `id` moved to `index` among them, counted as they stand before
 * the move, joining or leaving a box as {@link settleBoxMembership} puts it.
 */
export function moveParticipant(data: SequenceData, id: string, index: number): SequenceData {
  const from = data.participants.findIndex((p) => p.id === id);
  if (from < 0 || index === from || index === from + 1) return data;
  const p = data.participants[from]!;
  const rest = data.participants.filter((_, i) => i !== from);
  const at = index > from ? index - 1 : index;
  return settleBoxMembership({ ...data, participants: [...rest.slice(0, at), p, ...rest.slice(at)] }, id);
}

/** Message `id`'s `end` moved to `participant`'s lifeline. Nothing changes where a `create` of `participant` stands below the message. */
export function reconnectMessage(data: SequenceData, id: string, end: 'from' | 'to', participant: string): SequenceData {
  const step = findStep(data.steps, id);
  if (step?.kind !== 'message' || step[end] === participant || !data.participants.some((p) => p.id === participant)) return data;
  return keepingMarks(data, { ...data, steps: mapSteps(data.steps, (s) => (s === step ? { ...step, [end]: participant } : s)) });
}

/** `data` with `target`'s text set to `text`. Empty text clears a label; a note keeps its text as given. */
export function setSequenceText(data: SequenceData, target: SeqTextTarget, text: string): SequenceData {
  if ('participant' in target) {
    const at = data.participants.findIndex((p) => p.id === target.participant);
    const p = data.participants[at];
    if (p === undefined || (p.label ?? p.id) === (text || p.id)) return data;
    const { label: _label, ...rest } = p;
    const next = text === '' || text === p.id ? rest : { ...rest, label: text };
    return { ...data, participants: data.participants.map((q, i) => (i === at ? next : q)) };
  }
  if ('box' in target) {
    const boxes = data.boxes?.map((b) => {
      if (b.id !== target.box || (b.label ?? '') === text) return b;
      const { label: _label, ...rest } = b;
      return text === '' ? rest : { ...rest, label: text };
    });
    return boxes === undefined || boxes.every((b, i) => b === data.boxes![i]) ? data : { ...data, boxes };
  }
  if ('fragment' in target) {
    const steps = mapSteps(data.steps, (s) => {
      if (s.kind !== 'fragment' || s.id !== target.fragment) return s;
      const section = s.sections.find((sec) => sec.id === target.section);
      if (section === undefined || (section.label ?? '') === text) return s;
      const { label: _label, ...rest } = section;
      const next = text === '' ? rest : { ...rest, label: text };
      return { ...s, sections: s.sections.map((sec) => (sec === section ? next : sec)) };
    });
    return steps === data.steps ? data : { ...data, steps };
  }
  const steps = mapSteps(data.steps, (s) => {
    if (s.kind === 'note' && s.id === target.step && s.text !== text) return { ...s, text };
    if (s.kind !== 'message' || s.id !== target.step || (s.text ?? '') === text) return s;
    const { text: _text, ...rest } = s;
    return text === '' ? rest : { ...rest, text };
  });
  return steps === data.steps ? data : { ...data, steps };
}

/** The text `target` holds in `data`, as an edit opens on it. */
export function sequenceTextOf(data: SequenceData, target: SeqTextTarget): string | null {
  if ('participant' in target) {
    const p = data.participants.find((q) => q.id === target.participant);
    return p === undefined ? null : p.label ?? p.id;
  }
  if ('box' in target) {
    const b = data.boxes?.find((q) => q.id === target.box);
    return b === undefined ? null : b.label ?? '';
  }
  if ('fragment' in target) {
    const f = findStep(data.steps, target.fragment);
    const section = f?.kind === 'fragment' ? f.sections.find((sec) => sec.id === target.section) : undefined;
    return section === undefined ? null : section.label ?? '';
  }
  const s = findStep(data.steps, target.step);
  return s?.kind === 'message' ? s.text ?? '' : s?.kind === 'note' ? s.text : null;
}
