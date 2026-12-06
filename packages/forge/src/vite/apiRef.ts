import type ts from 'typescript';
import type { ApiMember, ApiRef } from '../story/api.ts';
import { type ApiReading, docOf, filesOf } from './apiReading.ts';

/** What `ref` holds: the type of `current` on the ref object it accepts, and its members but the platform's own. */
export function refOf(
  reading: ApiReading,
  prop: ts.Symbol,
  record: (symbol: ts.Symbol) => void,
  define: (symbol: ts.Symbol, text: string) => void,
  defineType: (symbol: ts.Symbol) => void,
): ApiRef | null {
  const { tsm, checker, at } = reading;
  const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(prop, at));
  for (const part of type.isUnion() ? type.types : [type]) {
    const current = part.getProperty('current');
    if (!current) continue;
    const held = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(current, at));
    const name = checker.typeToString(held, undefined, tsm.TypeFormatFlags.NoTruncation);
    const named = held.aliasSymbol ?? held.getSymbol();
    if (named) defineType(named);
    const declared = (held.getSymbol() ?? held.aliasSymbol)?.getDeclarations() ?? [];
    if (declared.length > 0 && declared.every((d) => reading.platform(d.getSourceFile().fileName))) {
      return { type: name, members: [] };
    }
    const own = (member: ts.Symbol) => {
      const files = filesOf(member);
      return files.length === 0 || !files.every(reading.platform);
    };
    const members = checker.getPropertiesOfType(held).filter((member) => own(member) && reachable(tsm, member)).map((member) => {
      record(member);
      const entry = memberEntry(reading, member);
      define(member, entry.signature);
      return entry;
    });
    return { type: name, members };
  }
  return null;
}

function memberEntry(reading: ApiReading, member: ts.Symbol): ApiMember {
  const { tsm, checker, at } = reading;
  const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(member, at));
  const [call] = type.getCallSignatures();
  const declarations = member.getDeclarations() ?? [];
  const entry: ApiMember = {
    name: member.getName(),
    kind: call ? 'method' : 'property',
    signature: call
      ? checker.signatureToString(call, undefined, tsm.TypeFormatFlags.WriteArrowStyleSignature | tsm.TypeFormatFlags.NoTruncation)
      : checker.typeToString(type, undefined, tsm.TypeFormatFlags.NoTruncation),
    readonly: declarations.some((d) => (tsm.getCombinedModifierFlags(d) & tsm.ModifierFlags.Readonly) !== 0),
  };
  const description = docOf(reading, member);
  if (description) entry.description = description;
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
