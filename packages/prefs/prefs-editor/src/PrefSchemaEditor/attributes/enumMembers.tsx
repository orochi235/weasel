// The controls for an enum's options, and for the groups they may follow.

import { useState } from 'react';
import type { PrefEnumOption } from '@weasel-js/prefs';
import { type EnumMember, type EnumMembers, enumParentsFor } from '@weasel-js/prefs/edit';
import { Checkbox, Input, type LeafContext, type LeafRenderer, PrefMixed, Select, TokenField } from '@weasel-js/ui';
import s from '../PrefSchemaEditor.module.css';

/** `member` with `key` set to `value`, or without it where `value` is empty: a member keeps only what it says. */
function memberWith<T extends EnumMember>(member: T, key: keyof T & string, value: string | boolean): T {
  const next = { ...member };
  if (value === '' || value === false) delete (next as Partial<T>)[key];
  else Object.assign(next, { [key]: value });
  return next;
}

/** Why a member's stored value cannot stand, if it cannot: an enum's options and groups are told apart by it. */
function valueProblem(rows: readonly EnumMember[], others: readonly EnumMember[], i: number): string | undefined {
  const { value } = rows[i]!;
  if (value === '') return 'Value is empty';
  if (rows.findIndex((row) => row.value === value) < i || others.some((other) => other.value === value)) return 'Repeats an earlier value';
  return undefined;
}

interface MemberFieldProps<T> {
  member: T;
  set(next: T): void;
  /** What is wrong with the value it has, and what would be with `value` in its place. */
  problem: string | undefined;
  problemWith(value: string): string | undefined;
  members: EnumMembers;
}

/** The value a member is stored by. One that can't stand is held here until it can, so that what follows the member is
 *  never left naming another by the same value. */
function ValueField<T extends EnumMember>({ member, set, problem: held, problemWith }: Omit<MemberFieldProps<T>, 'members'>) {
  const [typed, setTyped] = useState<string>();
  const value = typed ?? member.value;
  const problem = typed === undefined ? held : problemWith(typed);
  return (
    <Input className={s.symbol} label="Value stored" value={value} invalid={problem !== undefined} errorMessage={problem}
      onChange={(next) => {
        const isHeld = problemWith(next) !== undefined;
        setTyped(isHeld ? next : undefined);
        if (!isHeld) set({ ...member, value: next });
      }} />
  );
}

const NONE = '';

/** Which member this one follows. A parent the enum lacks is listed as it is written. */
function ParentField<T extends EnumMember>({ member, set, members }: Omit<MemberFieldProps<T>, 'problem' | 'problemWith'>) {
  // One with no value, or a repeated one, can't be told from another.
  const offered = enumParentsFor(members, member.value).filter(({ value }, i, all) => value !== NONE && all.findIndex((each) => each.value === value) === i)
    .map(({ value, label }) => ({ value, label: label || value }));
  const { parent } = member;
  if (offered.length === 0 && parent === undefined) return null;
  const isUnknown = parent !== undefined && !offered.some(({ value }) => value === parent);
  return (
    <Select label="Follows" selectedKey={parent ?? NONE} onSelectionChange={(key) => set(memberWith(member, 'parent', String(key ?? NONE)))}
      options={[{ value: NONE, label: 'The shared value' }, ...(isUnknown ? [{ value: parent, label: parent }] : []), ...offered]} />
  );
}

/** What an option has that a group lacks. */
function OptionFields({ option, set }: { option: PrefEnumOption; set(next: PrefEnumOption): void }) {
  return (
    <>
      <Input label="Description" value={option.description ?? ''} onChange={(v) => set(memberWith(option, 'description', v))} />
      <Checkbox isSelected={option.disabled === true} onChange={(on) => set(memberWith(on ? option : memberWith(option, 'disabledReason', ''), 'disabled', on))}>Disabled</Checkbox>
      {option.disabled === true && (
        <Input label="Why disabled" value={option.disabledReason ?? ''} onChange={(v) => set(memberWith(option, 'disabledReason', v))} />
      )}
    </>
  );
}

/** One of an enum's lists of members as chips: each shows its label, and its stored value on hover; typing adds one stored as
 *  typed. Where the selected enums' lists differ, it says so until asked to replace them all. */
function MembersField({ ctx, attr, peers }: { ctx: LeafContext; attr: 'options' | 'groups'; peers: EnumMembers }) {
  if (ctx.mixed) return <PrefMixed onReplace={ctx.disabled ? undefined : () => ctx.setValue([])} />;
  const rows = (ctx.value as EnumMember[] | undefined) ?? [];
  const members: EnumMembers = { ...peers, [attr]: rows };
  const others = (attr === 'options' ? members.groups : members.options) ?? [];
  const isOptions = attr === 'options';
  return (
    <TokenField<EnumMember>
      aria-label={isOptions ? 'Options' : 'Groups'}
      placeholder={isOptions ? 'Add option…' : 'Add group…'}
      reorder
      value={rows}
      onChange={ctx.setValue}
      label={(member) => member.label || member.value}
      tooltip={(member) => <code>{member.value}</code>}
      create={(text) => ({ value: text, label: text })}
      problem={(all, i) => valueProblem(all, others, i)}
      renderEditor={(member, set, i) => (
        <>
          <ValueField member={member} set={set} problem={valueProblem(rows, others, i)}
            problemWith={(value) => valueProblem([...rows.filter((_, at) => at !== i), { ...member, value }], others, rows.length - 1)} />
          <Input label="Label shown" value={member.label} onChange={(v) => set({ ...member, label: v })} />
          <ParentField member={member} set={set} members={members} />
          {isOptions && <OptionFields option={member as PrefEnumOption} set={set} />}
        </>
      )}
    />
  );
}

/** The renderers of an enum's `options` and `groups`. `peersOf` is what the enum a control edits holds, so that each list can
 *  offer the other's members as parents. */
export function enumMemberRenderers(peersOf: (ctx: LeafContext) => EnumMembers): Record<'schema-enum-options' | 'schema-enum-groups', LeafRenderer> {
  const drawn = (attr: 'options' | 'groups'): LeafRenderer =>
    Object.assign<LeafRenderer, { group: boolean }>((ctx) => <MembersField ctx={ctx} attr={attr} peers={peersOf(ctx)} />, { group: true });
  return { 'schema-enum-options': drawn('options'), 'schema-enum-groups': drawn('groups') };
}

