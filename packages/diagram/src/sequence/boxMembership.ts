import type { SequenceData } from './types';

/** Gather each box's columns at its first known member, with first box ownership. */
export function normalizeBoxMembership(data: SequenceData): SequenceData {
  if (data.boxes === undefined || data.boxes.length === 0) return data;
  const known = new Set(data.participants.map(({ id }) => id));
  const owner = new Map<string, number>();
  const boxes = data.boxes.map((box, index) => {
    const members = box.members.filter((id) => {
      if (!known.has(id)) return true;
      if (owner.has(id)) return false;
      owner.set(id, index);
      return true;
    });
    return members.length === box.members.length ? box : { ...box, members };
  });
  const groups = new Map<number, SequenceData['participants'][number][]>();
  for (const participant of data.participants) {
    const index = owner.get(participant.id);
    if (index === undefined) continue;
    const group = groups.get(index);
    if (group === undefined) groups.set(index, [participant]);
    else group.push(participant);
  }
  const participants = data.participants.flatMap((participant) => {
    const index = owner.get(participant.id);
    if (index === undefined) return [participant];
    const group = groups.get(index) ?? [];
    groups.delete(index);
    return group;
  });
  return participants.every((p, index) => p === data.participants[index]) && boxes.every((box, index) => box === data.boxes![index])
    ? data : { ...data, participants, boxes };
}
