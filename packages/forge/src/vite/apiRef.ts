import type ts from 'typescript';
import type { ApiMember, ApiRef } from '../story/api.ts';
import { type ApiReading, docOf, filesOf, nullishArms, tagText, unionText } from './apiReading.ts';

/** What each accepted ref holds, with alternate signatures for members shared by different handles. */
export function refOf(
  reading: ApiReading,
  props: readonly ts.Symbol[],
  record: (symbol: ts.Symbol) => void,
  define: (symbol: ts.Symbol, text: string) => void,
  defineType: (symbol: ts.Symbol) => void,
): ApiRef | null {
  const { checker, at } = reading;
  const targets: ApiRef[] = [];
  for (const prop of props) {
    const type = checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(prop, at));
    for (const part of type.isUnion() ? type.types : [type]) {
      const current = part.getProperty('current');
      if (current) targets.push(targetOf(reading, checker.getNonNullableType(checker.getTypeOfSymbolAtLocation(current, at)), record, define, defineType));
    }
  }
  if (targets.length === 0) return null;
  const members = new Map<string, [ApiMember, ...ApiMember[]]>();
  for (const target of targets) for (const member of target.members) {
    const group = members.get(member.name);
    if (group) group.push(member);
    else members.set(member.name, [member]);
  }
  return { type: unionText(reading.tsm, targets.map((target) => target.type)), members: [...members.values()].map((group) => mergeMembers(reading, group)) };
}

function mergeMembers({ tsm }: ApiReading, members: [ApiMember, ...ApiMember[]]): ApiMember {
  const [first] = members;
  if (members.length === 1) return first;
  const signatures = members.map(({ signature, overloads }) => {
    if (!overloads?.length) return signature;
    const calls = [signature, ...overloads].map((text) => {
      const source = tsm.createSourceFile('signature.ts', `type Call = ${text};`, tsm.ScriptTarget.Latest);
      const declaration = source.statements[0];
      if (!declaration || !tsm.isTypeAliasDeclaration(declaration) || !tsm.isFunctionTypeNode(declaration.type)) return text;
      const node = declaration.type;
      return `${source.text.slice(node.getStart(source), node.type.getStart(source)).replace(/=>\s*$/, '').trimEnd()}: ${node.type.getText(source)}`;
    });
    return `{ ${calls.join('; ')} }`;
  });
  const readonly = members.some((member) => member.readonly);
  if (signatures.every((signature) => signature === signatures[0])) return { ...first, readonly };
  const merged = { ...first, readonly, signature: unionText(tsm, signatures) };
  delete merged.overloads;
  return merged;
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
    define(member, entry.signature);
    for (const overload of entry.overloads ?? []) define(member, overload);
    return entry;
  });
  return { type: name, members };
}

function memberEntry(reading: ApiReading, member: ts.Symbol): ApiMember {
  const { tsm, checker, at } = reading;
  const full = checker.getTypeOfSymbolAtLocation(member, at);
  const type = checker.getNonNullableType(full);
  const nullish = nullishArms(reading, member);
  const [call, ...overloads] = nullish.length ? [] : type.getCallSignatures();
  const written = (signature: ts.Signature) =>
    checker.signatureToString(signature, undefined, tsm.TypeFormatFlags.WriteArrowStyleSignature | tsm.TypeFormatFlags.NoTruncation);
  const declarations = member.getDeclarations() ?? [];
  const entry: ApiMember = {
    name: member.getName(),
    kind: call ? 'method' : 'property',
    signature: call ? written(call) : type.flags & tsm.TypeFlags.Never
      ? checker.typeToString(full, undefined, tsm.TypeFormatFlags.NoTruncation)
      : unionText(tsm, [checker.typeToString(type, undefined, tsm.TypeFormatFlags.NoTruncation), ...nullish]),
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
