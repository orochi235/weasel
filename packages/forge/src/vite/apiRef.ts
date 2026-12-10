import type ts from 'typescript';
import type { ApiMember, ApiRef } from '../story/api.ts';
import { type ApiReading, docOf, filesOf, tagText } from './apiReading.ts';

/** What `ref` holds: the type of `current` on each ref object it accepts, and their members but the platform's own. */
export function refOf(
  reading: ApiReading,
  prop: ts.Symbol,
  record: (symbol: ts.Symbol) => void,
  define: (symbol: ts.Symbol, text: string) => void,
  defineType: (symbol: ts.Symbol) => void,
): ApiRef | null {
  const { checker, at } = reading;
  const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(prop, at));
  const targets: ApiRef[] = [];
  for (const part of type.isUnion() ? type.types : [type]) {
    const current = part.getProperty('current');
    if (current) targets.push(targetOf(reading, checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(current, at)), record, define, defineType));
  }
  if (targets.length === 0) return null;
  const members = new Map<string, ApiMember>();
  for (const target of targets) for (const member of target.members) if (!members.has(member.name)) members.set(member.name, member);
  return { type: [...new Set(targets.map((target) => target.type))].join(' | '), members: [...members.values()] };
}

/** One type a ref can hold, and its members but the platform's own. */
function targetOf(
  reading: ApiReading,
  held: ts.Type,
  record: (symbol: ts.Symbol) => void,
  define: (symbol: ts.Symbol, text: string) => void,
  defineType: (symbol: ts.Symbol) => void,
): ApiRef {
  const { tsm, checker } = reading;
  const name = checker.typeToString(held, undefined, tsm.TypeFormatFlags.NoTruncation);
  const named = held.aliasSymbol ?? held.getSymbol();
  if (named) defineType(named);
  const declared = (held.getSymbol() ?? held.aliasSymbol)?.getDeclarations() ?? [];
  if (declared.length > 0 && declared.every((d) => reading.platform(d.getSourceFile().fileName))) return { type: name, members: [] };
  const own = (member: ts.Symbol) => {
    const files = filesOf(member);
    return files.length === 0 || !files.every(reading.platform);
  };
  const members = checker.getPropertiesOfType(held).filter((member) => own(member) && reachable(tsm, member)).map((member) => {
    record(member);
    const entry = memberEntry(reading, member);
    define(member, [entry.signature, ...(entry.overloads ?? [])].join('\n'));
    return entry;
  });
  return { type: name, members };
}

function memberEntry(reading: ApiReading, member: ts.Symbol): ApiMember {
  const { tsm, checker, at } = reading;
  const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(member, at));
  const [call, ...overloads] = type.getCallSignatures();
  const written = (signature: ts.Signature) =>
    checker.signatureToString(signature, undefined, tsm.TypeFormatFlags.WriteArrowStyleSignature | tsm.TypeFormatFlags.NoTruncation);
  const declarations = member.getDeclarations() ?? [];
  const entry: ApiMember = {
    name: member.getName(),
    kind: call ? 'method' : 'property',
    signature: call ? written(call) : checker.typeToString(type, undefined, tsm.TypeFormatFlags.NoTruncation),
    readonly:
      declarations.some((d) => (tsm.getCombinedModifierFlags(d) & tsm.ModifierFlags.Readonly) !== 0) ||
      ((member.flags & tsm.SymbolFlags.GetAccessor) !== 0 && (member.flags & tsm.SymbolFlags.SetAccessor) === 0),
  };
  if (overloads.length > 0) entry.overloads = overloads.map(written);
  const description = docOf(reading, member);
  if (description) entry.description = description;
  const deprecated = tagText(reading, member, ['deprecated']);
  if (deprecated !== undefined) entry.deprecated = deprecated;
  return entry;
}

/** Whether code holding the ref can reach `member`: not a class's `private`, `protected` or `#private` one. */
function reachable(tsm: typeof ts, member: ts.Symbol): boolean {
  return !(member.getDeclarations() ?? []).some((declaration) => {
    const name = tsm.getNameOfDeclaration(declaration);
    const hidden = tsm.getCombinedModifierFlags(declaration) & (tsm.ModifierFlags.Private | tsm.ModifierFlags.Protected);
    return hidden !== 0 || (name !== undefined && tsm.isPrivateIdentifier(name));
  });
}
