// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { resolve } from 'node:path';
import { Project } from 'ts-morph';
import type { TraitSchemaIndex } from '../src/dev/traitSchemas.types.ts';
import { EventEmitter } from 'node:events';
import type { ViteDevServer } from 'vite';
import { traitSchemasPlugin } from '../vite-plugin-trait-schemas.ts';
import { SCHEMA_ENTRIES, extractTraitSchemas } from './extract.ts';
import { extractOps } from './extract-ops.ts';
import { EXTRA_DATA_ROW, extractShapes } from './extract-shapes.ts';
import { GESTURE_CATALOG_KEYS } from '../src/dev/registryEntries.ts';

const repoRoot = resolve(import.meta.dirname, '../../..');
let index: TraitSchemaIndex;
let files: ReadonlySet<string>;

beforeAll(() => {
  ({ index, files } = extractTraitSchemas(repoRoot));
}, 120_000);

describe('extractTraitSchemas', () => {
  it('reads the SceneNode union through the re-export that declares it', () => {
    expect(index.node.kinds).toEqual(['mark', 'group']);
    const mark = index.node.variants.find((v) => v.kind === 'mark');
    expect(mark?.properties.map((p) => p.name)).toEqual(expect.arrayContaining(['id', 'kind', 'pose', 'data']));
    expect(index.node.source.file).toBe('packages/core/src/core/scene/nodeTypes.ts');
    expect(index.node.source.line).toBeGreaterThan(1);
  });
});

describe('a missing entry', () => {
  it('costs only the surfaces that read it, not the whole index', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const gone = 'packages/gestures/src/ui/renamedAway.ts';
      const { index: partial, files: partialFiles } = extractTraitSchemas(repoRoot, [...SCHEMA_ENTRIES.filter((rel) => !rel.startsWith('packages/gestures/')), gone]);
      expect(partialFiles.has(resolve(repoRoot, gone))).toBe(true);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(gone));
      expect(Object.keys(partial.shapes)).toContain('rect');
      expect(Object.keys(partial.ops)).toContain('createInsertOp');
      expect(partial.node.kinds).toEqual(['mark', 'group']);
      expect(Object.keys(partial.exports).length).toBeGreaterThan(0);
    } finally {
      warn.mockRestore();
    }
  }, 120_000);
});

describe('extractOps', () => {
  it('lists every op factory the ops barrel exports, from whichever file declares it', () => {
    expect(Object.keys(index.ops)).toEqual(expect.arrayContaining([
      'createInsertOp', 'createSetDataOp', 'createSetHiddenOp', 'createSetLockedOp', 'createSetLayoutOp',
      'createSetLayerOp', 'createSetDependsOnOp', 'createArrangeOp', 'createReorderOp', 'createMoveToIndexOp',
      'createSetChildOrderOp',
    ]));
    expect(index.ops.createSetChildOrderOp?.source.file).toBe('packages/core/src/core/ops/reorder/setChildOrder.ts');
    expect(index.ops.createSetHiddenOp?.params.map((p) => p.name)).toContain('id');
  });

  it("lists a factory's parameters after the args object apart from the args' fields", () => {
    const arrange = index.ops.createArrangeOp!;
    expect(arrange.params.map((p) => p.name)).not.toContain('compute');
    expect(arrange.trailingParams).toEqual([
      expect.objectContaining({ name: 'compute', type: '() => ArrangedPose[]', optional: true }),
    ]);
    expect(index.ops.createSetHiddenOp?.trailingParams).toEqual([]);
  });

  it('reads further parameters with their defaults and @param docs', () => {
    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('/repo/packages/core/src/core/ops/index.ts', "export { createFooOp } from './foo';\n");
    project.createSourceFile('/repo/packages/core/src/core/ops/foo.ts', [
      '/** @param scale How far to grow. */',
      'export function createFooOp(args: { id: string }, scale = 2, then?: () => void): unknown { return args; }',
    ].join('\n'));
    const foo = extractOps(project, '/repo').createFooOp;
    expect(foo?.params).toEqual([expect.objectContaining({ name: 'id', type: 'string' })]);
    expect(foo?.trailingParams).toEqual([
      { name: 'scale', type: 'number', optional: true, defaultLiteral: '2', doc: 'How far to grow.' },
      { name: 'then', type: '() => void', optional: true },
    ]);
  });

  it.each([
    'type FooArgs = { id: string } & { label?: string };',
    'interface Base { id: string } interface FooArgs extends Base { label?: string }',
  ])('reads all argument fields from %s', (declaration) => {
    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('/repo/packages/core/src/core/ops/index.ts', "export { createFooOp } from './foo';\n");
    project.createSourceFile('/repo/packages/core/src/core/ops/foo.ts', [
      declaration,
      'export function createFooOp(args: FooArgs): unknown { return args; }',
    ].join('\n'));
    const ops = extractOps(project, '/repo');
    expect(ops.createFooOp?.params).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'id', type: 'string', optional: false }),
      expect.objectContaining({ name: 'label', type: 'string', optional: true }),
    ]));
  });
});

describe('extractGestures', () => {
  const SPEC_KINDS = [
    'key', 'keyHeld', 'wheel', 'pinch', 'click', 'doubleClick', 'contextMenu', 'drag', 'pointerDown',
    'hover', 'longPress', 'multiTouch', 'multiTouchTap', 'drop', 'carry', 'paste',
  ];

  it('has one entry per GestureSpec kind, with that spec\'s fields', () => {
    expect(Object.keys(index.gestures).sort()).toEqual([...SPEC_KINDS].sort());
    expect(index.gestures.drag?.fields.map((f) => f.name)).toEqual(['button', 'target', 'mods', 'phase']);
    expect(index.gestures.drag?.source?.file).toBe('packages/gestures/src/ui/spec.ts');
  });

  it('is the list the inspector\'s gesture catalog pages through', () => {
    expect([...GESTURE_CATALOG_KEYS].sort()).toEqual([...SPEC_KINDS].sort());
  });
});

describe('extractShapes', () => {
  it('has a schema per kind the insert dep builds, read from the type its data is declared as', () => {
    expect(Object.keys(index.shapes).sort()).toEqual(
      ['ellipse', 'image', 'line', 'path', 'pencil', 'polygon', 'rect', 'star'],
    );
    const rect = index.shapes.rect!;
    expect(rect.pose.map((p) => p.name)).toEqual(expect.arrayContaining(['x', 'y', 'width', 'height']));
    expect(rect.data.map((p) => p.name)).toEqual(['path', 'fill', 'stroke', 'minSize']);
    expect(index.shapes.polygon?.data.map((p) => p.name)).toEqual(['path', 'generator', 'fill', 'stroke', 'minSize']);
    expect(index.shapes.image?.data.map((p) => p.name)).toEqual(['image', 'minSize']);
    expect(rect.source.file).toBe('packages/editing/src/deps/insert.ts');
  });

  it('lists the minimum size an insert adds after the kind builds its data, on every kind', () => {
    for (const shape of Object.values(index.shapes)) {
      expect(shape.data.find((p) => p.name === 'minSize'), shape.id).toMatchObject({ type: 'MinSize', optional: true });
    }
  });

  it("keeps a pen path's painted fill and its caller's extra data", () => {
    const data = index.shapes.path!.data;
    const fill = data.find((p) => p.name === 'fill')!;
    expect(fill.optional).toBe(true);
    expect(fill.type).toMatch(/Fill/);
    expect(fill.type).toMatch(/null/);
    expect(data.find((p) => p.name === EXTRA_DATA_ROW)).toMatchObject({ type: 'unknown', optional: true });
  });

  it("gives a pencil's path by type, whichever branch built it", () => {
    const type = index.shapes.pencil!.data.find((p) => p.name === 'path')!.type;
    expect(type.split(' | ').sort()).toEqual(['PolygonPath', 'RectPath']);
  });

  it('labels no expression as a default', () => {
    for (const shape of Object.values(index.shapes)) {
      for (const p of shape.data) expect(p.defaultLiteral, `${shape.id}.${p.name}`).toBeUndefined();
    }
  });

  it("merges a union kind's members, a property some lack being optional", () => {
    const project = new Project({ useInMemoryFileSystem: true });
    project.createSourceFile('/repo/packages/editing/src/deps/insert.ts', [
      "export const KIT_INSERT_KINDS = ['blob'];",
      'interface KitInsertData { blob: { a: number; b: string } | { a: string; c?: boolean } }',
    ].join('\n'));
    const blob = extractShapes(project, '/repo').blob!;
    expect(blob.data).toEqual([
      { name: 'a', type: expect.stringMatching(/^(number \| string|string \| number)$/), optional: false },
      { name: 'b', type: 'string', optional: true },
      { name: 'c', type: expect.any(String), optional: true },
    ]);
    expect(blob.source.line).toBe(2);
  });
});

const pose = resolve(repoRoot, 'packages/geom/src/poseFrame.ts');
const opTest = resolve(repoRoot, 'packages/core/src/core/ops/reorder/reorderOps.pbt.test.ts');

it('tracks the files the extractor reads, including its imported types', () => {
  const sources = [
    ...Object.values(index.shapes), ...Object.values(index.ops),
    ...Object.values(index.gestures), index.node,
  ].flatMap((schema) => (schema.source ? [schema.source.file] : []));
  for (const file of new Set(sources)) expect(files.has(resolve(repoRoot, file)), file).toBe(true);
  expect(files.has(pose)).toBe(true);
  expect(files.has(opTest)).toBe(false);
});

it('refreshes a loaded index for a type dependency edit only', () => {
  const watcher = Object.assign(new EventEmitter(), { add: vi.fn() });
  const mod = { id: '\0virtual:weasel-trait-schemas' };
  const getModuleById = vi.fn<(id: string) => typeof mod | undefined>().mockReturnValue(undefined);
  const server = {
    watcher,
    moduleGraph: { getModuleById, invalidateModule: vi.fn() },
    reloadModule: vi.fn(async () => {}),
    ws: { send: vi.fn() },
  };
  const plugin = traitSchemasPlugin({ repoRoot });
  (plugin.configureServer as (s: ViteDevServer) => void)(server as unknown as ViteDevServer);
  watcher.emit('change', pose);
  expect(server.reloadModule).not.toHaveBeenCalled();
  expect(server.ws.send).not.toHaveBeenCalled();

  (plugin.load as (id: string) => string)(mod.id);
  expect(watcher.add).toHaveBeenCalledWith(expect.arrayContaining([pose]));
  getModuleById.mockReturnValue(mod);
  watcher.emit('change', opTest);
  expect(server.reloadModule).not.toHaveBeenCalled();
  watcher.emit('change', pose);
  expect(server.moduleGraph.invalidateModule).toHaveBeenCalledWith(mod);
  expect(server.reloadModule).toHaveBeenCalledWith(mod);
  expect(server.ws.send).not.toHaveBeenCalled();
}, 120_000);
