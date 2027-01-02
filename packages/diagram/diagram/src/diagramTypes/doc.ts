/** Reading and writing a scene's {@link DIAGRAM_TYPE_DOC_KEY} value. Each write is one undo entry. */
import { getOwn } from '@weasel-js/registry';
import { DIAGRAM_TYPES, FLOWCHART_TYPE } from './catalog';
import { DIAGRAM_TYPE_DOC_KEY, FLOWCHART_NOTATION, type DiagramType, type DiagramTypeDoc } from './types';

/** A scene as the type readers use it. */
export interface DiagramTypeReadable {
  doc: { get(key: string): unknown };
}

/** A scene as the type writers use it. */
export interface DiagramTypeScene {
  doc: { get(key: string): unknown; set(key: string, value: unknown): void };
  batch<T>(label: string, fn: () => T): T;
}

/** Options for the diagram type writers. */
export interface DiagramTypeWriteOptions {
  /** The catalog type ids resolve in. Default {@link DIAGRAM_TYPES}. */
  types?: Readonly<Record<string, DiagramType>>;
  label?: string;
}

/** The type `types` falls back to: its flowchart, else its first type, else the shipped flowchart for an empty catalog. */
const fallbackTypeIn = (types: Readonly<Record<string, DiagramType>>): DiagramType =>
  getOwn(types, FLOWCHART_TYPE.id) ?? Object.values(types)[0] ?? FLOWCHART_TYPE;

/** The type `id` names in `types`: its own entry, else the catalog's fallback when that is the one named. Every
 *  reader and writer resolves an id here, so what one saves the others read. */
const typeNamed = (types: Readonly<Record<string, DiagramType>>, id: string): DiagramType | undefined => {
  const fallback = fallbackTypeIn(types);
  return getOwn(types, id) ?? (fallback.id === id ? fallback : undefined);
};

/** A new document's value for type `id`: it, and its groups. The catalog's fallback (its flowchart, else its first
 *  type) for an id `types` lacks. */
export function diagramTypeDocValue(id: string, types: Readonly<Record<string, DiagramType>> = DIAGRAM_TYPES): DiagramTypeDoc {
  const type = typeNamed(types, id) ?? fallbackTypeIn(types);
  return { type: type.id, groups: [...type.groups] };
}

/** The type and shown groups a scene holds. A scene holding none, or naming a type `types` lacks,
 *  reads as the catalog's fallback with its groups: its flowchart, else its first type. */
export function diagramTypeDocOf(scene: DiagramTypeReadable, types: Readonly<Record<string, DiagramType>> = DIAGRAM_TYPES): DiagramTypeDoc {
  const value = scene.doc.get(DIAGRAM_TYPE_DOC_KEY) as Partial<DiagramTypeDoc> | null | undefined;
  const id = typeof value?.type === 'string' && typeNamed(types, value.type) !== undefined ? value.type : null;
  if (id === null) return diagramTypeDocValue(fallbackTypeIn(types).id, types);
  const groups = Array.isArray(value?.groups) ? value.groups.filter((g): g is string => typeof g === 'string') : null;
  return groups === null ? diagramTypeDocValue(id, types) : { type: id, groups };
}

/** The type a scene holds, as {@link diagramTypeDocOf} reads it. */
export function diagramTypeOf(scene: DiagramTypeReadable, types: Readonly<Record<string, DiagramType>> = DIAGRAM_TYPES): DiagramType {
  return typeNamed(types, diagramTypeDocOf(scene, types).type) ?? fallbackTypeIn(types);
}

/** The notation a graph page of the scene's type is written in. */
export const diagramNotationOf = (scene: DiagramTypeReadable, types: Readonly<Record<string, DiagramType>> = DIAGRAM_TYPES): string =>
  diagramTypeOf(scene, types).notations?.[0] ?? FLOWCHART_NOTATION;

/** Whether pages of `type` are written as a flowchart's because it names no notation of its own. */
const writesFlowchartByDefault = (type: DiagramType): boolean => type.notations?.[0] === undefined;

/** The type whose pages `notation` writes, unset read as a flowchart's: the first in `types` to list it. A flowchart's,
 *  when none lists it, is a type's that names no notations, the catalog's fallback first. `null` when there is none. */
export function diagramTypeOfNotation(notation: string | undefined, types: Readonly<Record<string, DiagramType>> = DIAGRAM_TYPES): DiagramType | null {
  const n = notation ?? FLOWCHART_NOTATION;
  const all = Object.values(types);
  const listed = all.find((t) => (t.notations ?? []).includes(n));
  if (listed !== undefined || n !== FLOWCHART_NOTATION) return listed ?? null;
  const unnamed = all.filter(writesFlowchartByDefault);
  const fallback = fallbackTypeIn(types);
  return unnamed.find((t) => t === fallback) ?? unnamed[0] ?? null;
}

function write(scene: DiagramTypeScene, value: DiagramTypeDoc, label: string): void {
  scene.batch(label, () => scene.doc.set(DIAGRAM_TYPE_DOC_KEY, value));
}

/** Makes the scene type `id`, its shown groups replaced by the type's. */
export function setDiagramType(scene: DiagramTypeScene, id: string, opts: DiagramTypeWriteOptions = {}): void {
  const value = diagramTypeDocValue(id, opts.types);
  write(scene, value, opts.label ?? `Diagram type: ${typeNamed(opts.types ?? DIAGRAM_TYPES, value.type)?.label ?? value.type}`);
}

/** Shows stencil group `id` after the ones shown. Nothing when it is shown already. */
export function addStencilGroup(scene: DiagramTypeScene, id: string, opts: DiagramTypeWriteOptions = {}): void {
  const doc = diagramTypeDocOf(scene, opts.types);
  if (doc.groups.includes(id)) return;
  write(scene, { type: doc.type, groups: [...doc.groups, id] }, opts.label ?? 'Add shapes');
}

/** Stops showing stencil group `id`. Nothing when it is not shown. */
export function removeStencilGroup(scene: DiagramTypeScene, id: string, opts: DiagramTypeWriteOptions = {}): void {
  const doc = diagramTypeDocOf(scene, opts.types);
  if (!doc.groups.includes(id)) return;
  write(scene, { type: doc.type, groups: doc.groups.filter((g) => g !== id) }, opts.label ?? 'Remove shapes');
}
