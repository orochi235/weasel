import { readFileSync, statSync } from 'node:fs';
import { relative } from 'node:path';
import { packageRootOf } from '../packageName.ts';
import type { ApiMember, ApiProp, ApiTypeRef } from '../../story/api.ts';
import type { ReadApi } from '../apiTable.ts';
import { overloadRefsOf } from '../typeDefs.ts';
import { collect, handleOf, membersOf, propsTypeOf } from './collect.ts';
import { indexProject, Kind, type TdIndex, type TdReflection, type TdType, type TypedocHref } from './json.ts';
import { descriptionOf, type Linker, signatureText, tagOf, unfenced } from './print.ts';

export type { TypedocHref, TypedocTarget } from './json.ts';

/** What TypeDoc's comments say about one prop or member. */
export interface EntryDocs {
  description?: string;
  deprecated?: string;
  default?: string;
  /** The type it is inherited from, when it is not declared on the one the component names. */
  inheritedFrom?: string;
}

export interface MemberDocs extends EntryDocs {
  /** A method's every overload, arrow style; empty for a property. */
  signatures: string[];
}

/** A component as TypeDoc documents it: its page, its props, and its ref handle's members, by name. */
export interface ComponentDocs {
  href?: string;
  props: Map<string, EntryDocs>;
  members: Map<string, MemberDocs>;
}

/** A TypeDoc project, read. */
export interface TypedocDocs {
  /** When its JSON was written, in ms. */
  mtime: number;
  /** The component exported as `name` and declared in `file`, an absolute path; null when TypeDoc has none. */
  component(name: string, file: string): ComponentDocs | null;
}

const slashed = (file: string) => file.replace(/\\/g, '/');

/** Reads TypeDoc's JSON, `project`, written at `mtime`; `href` names each export's page. */
export function readTypedoc(project: unknown, mtime: number, href?: TypedocHref): TypedocDocs {
  const index = indexProject(project as TdReflection);
  const linker: Linker = { index, href };
  return {
    mtime,
    component(name, file) {
      const found = exportIn(index, name, file);
      if (!found) return null;
      const props = new Map<string, TdReflection>();
      const handle: TdType[] = [];
      collect(index, propsTypeOf(index, found), props, handle, new Set());
      // A class component's ref holds its instance.
      if (found.kind === Kind.Class) handle.push({ type: 'reference', target: found.id, name: found.name });
      const ref = props.get('ref');
      if (ref?.type) handle.push(ref.type);
      props.delete('ref');
      props.delete('key');
      const members = new Map<string, TdReflection>();
      for (const type of handle) membersOf(index, handleOf(index, type), members, new Set());
      const target = index.exportOf.get(found.id);
      const page = target && href?.(target);
      return {
        ...(page ? { href: page } : {}),
        props: new Map([...props].map(([key, prop]) => [key, entryDocs(prop, commentOf(prop), linker)])),
        members: new Map([...members].map(([key, member]) => [key, memberDocs(member, linker)])),
      };
    },
  };
}

/** How much of `at` an export's source names, as a path suffix: 0 when none does. */
const suffixOf = (e: TdReflection, at: string): number =>
  Math.max(
    0,
    ...(e.sources ?? []).map(({ fileName }) => {
      const tail = slashed(fileName).replace(/^(?:\.\.?\/)+/, '');
      if (/^(?:\/|[A-Za-z]:\/)/.test(tail)) return at === tail ? tail.length : 0;
      return at.endsWith(`/${tail}`) ? tail.length : 0;
    }),
  );

/**
 * The component export `name` declared in `file`. TypeDoc may write each package's paths relative to that package,
 * so a match that reaches no higher than `file`'s package is taken only from that package: where TypeDoc does not say
 * which package it documented, the component has no docs rather than perhaps another's.
 */
function exportIn(index: TdIndex, name: string, file: string): TdReflection | undefined {
  const at = slashed(file);
  const scored = index.exports
    .filter((e) => e.name === name && (e.kind === Kind.Variable || e.kind === Kind.Function || e.kind === Kind.Class))
    .map((e) => ({ e, suffix: suffixOf(e, at) }))
    .filter(({ suffix }) => suffix > 0);
  const pkg = packageRootOf(file);
  const named = (module: string | undefined) =>
    pkg !== null && (module === pkg.name || module?.startsWith(`${pkg.name}/`) === true);
  const own = scored.filter(({ e }) => named(index.packageOf.get(e.id)));
  const eligible = own.length > 0 ? own : scored;
  const best = Math.max(0, ...eligible.map(({ suffix }) => suffix));
  const found = eligible.filter(({ suffix }) => suffix === best).map(({ e }) => e);
  const [only] = found;
  if (found.length === 1 && only) {
    const above = !pkg || best > slashed(relative(pkg.dir, file)).length;
    return above || named(index.packageOf.get(only.id)) ? only : undefined;
  }
  if (!pkg) return undefined;
  const entryMatches = found.filter((e) => named(index.exportOf.get(e.id)?.modules[0]));
  return entryMatches.length === 1 ? entryMatches[0] : undefined;
}

/** A prop's or member's comment: TypeDoc writes a method's on its first signature. */
const commentOf = (entry: TdReflection): TdReflection['comment'] => entry.comment ?? entry.signatures?.[0]?.comment;

function entryDocs(entry: TdReflection, comment: TdReflection['comment'], linker: Linker): EntryDocs {
  const docs: EntryDocs = {};
  const description = descriptionOf(comment, linker);
  if (description) docs.description = description;
  const deprecated = tagOf(comment, ['@deprecated'], linker);
  if (deprecated !== undefined) docs.deprecated = deprecated;
  const fallback = tagOf(comment, ['@default', '@defaultValue'], linker);
  if (fallback) docs.default = unfenced(fallback);
  const from = entry.inheritedFrom?.name?.split('.')[0];
  if (from) docs.inheritedFrom = from;
  return docs;
}

/** A function type's call signatures, as a property holding a function declares them; none for any other type. */
const callSignaturesOf = (type: TdType | undefined): TdReflection[] =>
  type?.type === 'reflection' && !type.declaration?.children?.length ? (type.declaration?.signatures ?? []) : [];

function memberDocs(member: TdReflection, linker: Linker): MemberDocs {
  const signatures = member.kind === Kind.Method ? (member.signatures ?? []) : callSignaturesOf(member.type);
  return {
    ...entryDocs(member, commentOf(member) ?? (member.getSignature ?? member.setSignature)?.comment, linker),
    signatures: signatures.map((signature) => signatureText(signature, linker.index)),
  };
}

/**
 * TypeDoc's JSON at `file`, read again whenever it is rewritten; null while there is none, or it cannot be read.
 * `href` names each export's page.
 */
export function typedocSource(file: string, href?: TypedocHref): { docs(): TypedocDocs | null } {
  let read: { mtime: number; docs: TypedocDocs | null } | null = null;
  return {
    docs() {
      const mtime = mtimeOf(file);
      if (mtime === undefined) {
        read = null;
        return null;
      }
      if (read?.mtime !== mtime) {
        let docs: TypedocDocs | null = null;
        try {
          docs = readTypedoc(JSON.parse(readFileSync(file, 'utf8')), mtime, href);
        } catch {
          docs = null;
        }
        read = { mtime, docs };
      }
      return read.docs;
    },
  };
}

/** When `file` was last modified, in ms; undefined when there is no such file. */
export function mtimeOf(file: string): number | undefined {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return undefined;
  }
}

/**
 * The API `live` read from the component's types, with what TypeDoc's comments say where TypeDoc documents the
 * component and none of the files it was read from changed after the JSON was written. The rows, their types and
 * their defaults stay the live reader's, so an edit shows at once; descriptions, deprecations, where a prop is
 * inherited from, a method's overloads and the component's page come from TypeDoc. `refsIn` finds the references in
 * those overloads to the definitions `live` carries.
 */
export function withTypedoc(
  live: ReadApi,
  docs: TypedocDocs | null,
  refsIn: (text: string) => ApiTypeRef[],
  modified: (file: string) => number | undefined = mtimeOf,
): ReadApi {
  if (!docs || !live.component) return live;
  const read = [live.component.file, ...live.sources];
  if (read.some((file) => (modified(file) ?? 0) > docs.mtime)) return live;
  const component = docs.component(live.component.name, live.component.file);
  if (!component) return live;
  const prop = (row: ApiProp): ApiProp => {
    const found = component.props.get(row.name);
    if (!found) return row;
    return {
      ...row,
      ...(row.default === undefined && found.default !== undefined ? { default: found.default } : {}),
      ...(found.description ? { description: found.description } : {}),
      ...(found.deprecated !== undefined ? { deprecated: found.deprecated } : {}),
      ...(found.inheritedFrom ? { inheritedFrom: found.inheritedFrom } : {}),
    };
  };
  const member = (row: ApiMember): ApiMember => {
    const found = component.members.get(row.name);
    if (!found) return row;
    const { overloads, overloadRefs, ...rest } = row;
    const documented = found.signatures.length > 1 ? found.signatures.slice(1) : undefined;
    return {
      ...rest,
      ...(found.description ? { description: found.description } : {}),
      ...(found.deprecated !== undefined ? { deprecated: found.deprecated } : {}),
      ...(found.inheritedFrom ? { inheritedFrom: found.inheritedFrom } : {}),
      ...(documented
        ? { overloads: documented, ...overloadRefsOf(documented, refsIn) }
        : { ...(overloads ? { overloads } : {}), ...(overloadRefs ? { overloadRefs } : {}) }),
    };
  };
  return {
    ...live,
    props: live.props.map(prop),
    ref: live.ref && { ...live.ref, members: live.ref.members.map(member) },
    ...(component.href ? { href: component.href } : {}),
  };
}
