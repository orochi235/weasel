// @vitest-environment node
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type InlineToken, parseInline } from '@weasel-js/ui/components/InlineMarkdown';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ReadApi } from '../apiTable';
import { readTypedoc, type TypedocDocs, type TypedocHref, typedocSource, withTypedoc } from './index';
import { Kind, type TdReflection, type TdType } from './json';
import { markdownOf, typeText } from './print';

const FIXTURE = join(import.meta.dirname, 'fixture.json');
const project: unknown = JSON.parse(readFileSync(FIXTURE, 'utf8'));
const href: TypedocHref = (to) => `ref:${[...to.modules, ...(to.kind === 'module' ? [] : [to.name])].join('/')}`;
const CHART = '/repo/packages/ui/src/Chart.tsx';

describe('readTypedoc', () => {
  const docs = readTypedoc(project, 0, href);
  const chart = docs.component('Chart', CHART)!;

  it('finds a component by its name and the file it is declared in', () => {
    expect(chart).not.toBeNull();
    expect(chart.href).toBe('ref:@demo/ui/Chart');
    expect(docs.component('Chart', '/repo/packages/ui/src/Other.tsx')).toBeNull();
    expect(docs.component('Missing', CHART)).toBeNull();
  });

  it("writes a prop's comment as markdown, its links resolved and its @see and @remarks after it", () => {
    expect(chart.props.get('label')?.description).toBe(
      'Shown beside the glyph, at each [`Point`](ref:@demo/ui/Point).\n\nRead once.\n\nSee also [`ChartHandle.toModel`](ref:@demo/ui/ChartHandle)',
    );
  });

  it('writes a link without a page as its name, and a plain or URL link as written', () => {
    expect(chart.props.get('linkplain')?.description).toBe('[the docs](https://example.com/docs) and `Elsewhere`');
    const bare = readTypedoc(project, 0).component('Chart', CHART)!;
    expect(bare.href).toBeUndefined();
    expect(bare.props.get('label')?.description).toMatch(/^Shown beside the glyph, at each `Point`\./);
  });

  it('reads @default as source text, @deprecated as markdown, and where a prop is inherited from', () => {
    expect(chart.props.get('size')).toEqual({ default: "'md'" });
    expect(chart.props.get('loud')).toEqual({ deprecated: 'use `tone`' });
    expect(chart.props.get('tone')).toEqual({ description: 'The ink.', inheritedFrom: 'Toned' });
  });

  it("reads the ref handle's member documentation", () => {
    expect(chart.members.get('toModel')).toEqual({
      description: 'Maps a plot point to the model.',
    });
    expect(chart.members.get('width')).toEqual({ description: 'In pixels.' });
  });

  it('reads the props of a type mapped over a union and indexed by it, as a discriminated props type is', () => {
    const pill = docs.component('Pill', '/repo/packages/ui/src/Pill.tsx')!;
    expect([...pill.props.keys()]).toEqual(['tone', 'shape']);
    expect(pill.props.get('shape')).toEqual({ description: 'The outline.' });
  });

  it('reads a function component in a subpath entry, its props an inline type', () => {
    const gauge = docs.component('Gauge', '/repo/packages/ui/src/charts/Gauge.tsx')!;
    expect(gauge.href).toBe('ref:@demo/ui/charts/Gauge');
    expect(gauge.props.get('value')).toEqual({ description: 'From 0 to 1.' });
    expect(gauge.members.size).toBe(0);
  });
});

describe('readTypedoc in a project whose paths are relative to each package', () => {
  let root = '';
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'forge-typedoc-packages-'));
    for (const [dir, name] of [['ui', '@a/ui'], ['kit', '@b/kit']]) {
      mkdirSync(join(root, dir, 'src'), { recursive: true });
      writeFileSync(join(root, dir, 'package.json'), JSON.stringify({ name }));
    }
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const button = (id: number, description: string): TdReflection => ({
    id,
    name: 'Button',
    variant: 'declaration',
    kind: 64,
    sources: [{ fileName: 'src/Button.tsx' }],
    signatures: [
      {
        id: id + 1,
        name: 'Button',
        variant: 'signature',
        kind: 4096,
        parameters: [
          {
            id: id + 2,
            name: 'props',
            variant: 'param',
            kind: 32768,
            type: {
              type: 'reflection',
              declaration: {
                id: id + 3,
                name: '__type',
                variant: 'declaration',
                kind: 65536,
                children: [{ id: id + 4, name: 'label', variant: 'declaration', kind: 1024, comment: { summary: [{ kind: 'text', text: description }] } }],
              },
            },
          },
        ],
      },
    ],
  });
  const packages = (): TdReflection => ({
    id: 0,
    name: 'docs',
    kind: 1,
    children: [
      { id: 10, name: '@a/ui', kind: 2, children: [button(11, 'The ui label.')] },
      { id: 20, name: '@b/kit', kind: 2, children: [button(21, 'The kit label.')] },
    ],
  });

  it("takes the component in the module named for the file's package, where two packages' paths share the suffix", () => {
    const docs = readTypedoc(packages(), 0);
    expect(docs.component('Button', join(root, 'kit', 'src', 'Button.tsx'))?.props.get('label')?.description).toBe('The kit label.');
    expect(docs.component('Button', join(root, 'ui', 'src', 'Button.tsx'))?.props.get('label')?.description).toBe('The ui label.');
  });

  it("prefers the file's package when a foreign source has a longer matching suffix", () => {
    const project = packages();
    const foreign = project.children?.[1]?.children?.[0];
    if (!foreign) throw new Error('Missing foreign component fixture');
    foreign.sources = [{ fileName: 'ui/src/Button.tsx' }];
    expect(readTypedoc(project, 0).component('Button', join(root, 'ui', 'src', 'Button.tsx'))?.props.get('label')?.description).toBe('The ui label.');
  });

  it("gives a package TypeDoc did not read no other package's docs for a same-named component", () => {
    const one: TdReflection = { id: 0, name: 'docs', kind: 1, children: [{ id: 10, name: '@a/ui', kind: 2, packageVersion: '1.0.0', children: [button(11, 'The ui label.')] }] };
    expect(readTypedoc(one, 0).component('Button', join(root, 'kit', 'src', 'Button.tsx'))).toBeNull();
    expect(readTypedoc(one, 0).component('Button', join(root, 'ui', 'src', 'Button.tsx'))).not.toBeNull();
    const unversioned: TdReflection = { ...one, children: [{ id: 10, name: '@a/ui', kind: 2, children: [button(11, 'The ui label.')] }] };
    expect(readTypedoc(unversioned, 0).component('Button', join(root, 'kit', 'src', 'Button.tsx'))).toBeNull();
    const single: TdReflection = { id: 0, name: 'docs', kind: 1, packageName: '@a/ui', children: [button(11, 'The ui label.')] };
    expect(readTypedoc(single, 0).component('Button', join(root, 'kit', 'src', 'Button.tsx'))).toBeNull();
  });

  it('tells an unscoped package with no version from an entry point named like one', () => {
    const at = (dir: string) => join(root, dir, 'src', 'Button.tsx');
    writeFileSync(join(root, 'ui', 'package.json'), JSON.stringify({ name: 'widgets' }));
    const several: TdReflection = { id: 0, name: 'docs', kind: 1, children: [{ id: 10, name: 'widgets', kind: 2, children: [button(11, 'The widgets label.')] }] };
    expect(readTypedoc(several, 0).component('Button', at('kit'))).toBeNull();
    expect(readTypedoc(several, 0).component('Button', at('ui'))).not.toBeNull();
    const entries: TdReflection = { ...several, packageName: '@b/kit', children: [{ id: 10, name: 'widgets', kind: 2, sources: [{ fileName: 'src/widgets.ts' }], children: [button(11, 'The kit label.')] }] };
    expect(readTypedoc(entries, 0).component('Button', at('kit'))).not.toBeNull();
    expect(readTypedoc(entries, 0).component('Button', at('ui'))).toBeNull();
  });

  it('takes a match whose path reaches above the package, whatever package TypeDoc read', () => {
    const merged = { ...button(11, 'The kit label.'), sources: [{ fileName: 'kit/src/Button.tsx' }] };
    const project: TdReflection = { id: 0, name: 'docs', kind: 1, packageName: 'root', children: [merged] };
    expect(readTypedoc(project, 0).component('Button', join(root, 'kit', 'src', 'Button.tsx'))?.props.get('label')?.description).toBe('The kit label.');
  });
});

describe('readTypedoc on a lone component', () => {
  const text = (value: string) => ({ summary: [{ kind: 'text', text: value }] });
  const lone = (fileName: string, props: TdReflection[]): TdReflection => ({
    id: 0,
    name: 'docs',
    kind: 1,
    children: [
      {
        id: 1,
        name: 'Button',
        variant: 'declaration',
        kind: 64,
        sources: [{ fileName }],
        signatures: [
          {
            id: 2,
            name: 'Button',
            variant: 'signature',
            kind: 4096,
            parameters: [
              {
                id: 3,
                name: 'props',
                variant: 'param',
                kind: 32768,
                type: { type: 'reflection', declaration: { id: 4, name: '__type', variant: 'declaration', kind: 65536, children: props } },
              },
            ],
          },
        ],
      },
    ],
  });
  const label: TdReflection = { id: 5, name: 'label', variant: 'declaration', kind: 1024, comment: text('The label.') };

  it('documents a prop declared as a method from its signature\'s comment', () => {
    const onSelect: TdReflection = {
      id: 6,
      name: 'onSelect',
      variant: 'declaration',
      kind: 2048,
      signatures: [{ id: 7, name: 'onSelect', variant: 'signature', kind: 4096, comment: text('Called on a pick.') }],
    };
    const docs = readTypedoc(lone('src/Button.tsx', [onSelect]), 0).component('Button', '/repo/src/Button.tsx');
    expect(docs?.props.get('onSelect')?.description).toBe('Called on a pick.');
  });

  it('matches a source TypeDoc wrote as an absolute path, and only that path', () => {
    const docs = readTypedoc(lone('/repo/src/Button.tsx', [label]), 0);
    expect(docs.component('Button', '/repo/src/Button.tsx')?.props.get('label')?.description).toBe('The label.');
    expect(docs.component('Button', '/other/repo/src/Button.tsx')).toBeNull();
  });

  it('matches a source TypeDoc wrote above its base path, with ../', () => {
    const docs = readTypedoc(lone('../other/src/Button.tsx', [label]), 0).component('Button', '/repo/other/src/Button.tsx');
    expect(docs?.props.get('label')?.description).toBe('The label.');
  });
});

describe('readTypedoc on the shapes a component and its props are declared in', () => {
  const FILE = '/repo/src/Thing.tsx';
  const sources = [{ fileName: 'src/Thing.tsx' }];
  const said = (text: string) => ({ summary: [{ kind: 'text', text }] });
  const prop = (id: number, name: string, text: string): TdReflection => ({ id, name, variant: 'declaration', kind: 1024, comment: said(text) });
  const react = (name: string, ...typeArguments: TdType[]): TdType => ({ type: 'reference', name, target: { packageName: '@types/react' }, typeArguments });
  const to = (target: number, name: string): TdType => ({ type: 'reference', target, name });
  const object = (id: number, children: TdReflection[]): TdType => ({
    type: 'reflection',
    declaration: { id, name: '__type', variant: 'declaration', kind: 65536, children },
  });
  const buttonProps: TdReflection = {
    id: 100,
    name: 'ButtonProps',
    variant: 'declaration',
    kind: 256,
    sources,
    children: [prop(101, 'onClick', 'Fires on a click.'), prop(102, 'label', 'The text.')],
  };
  const project = (...exports: TdReflection[]): unknown => ({ id: 0, name: 'docs', kind: 1, children: [buttonProps, ...exports] });
  const fn = (id: number, props: TdType): TdReflection => ({
    id,
    name: 'Thing',
    variant: 'declaration',
    kind: 64,
    sources,
    signatures: [{ id: id + 1, name: 'Thing', variant: 'signature', kind: 4096, parameters: [{ id: id + 2, name: 'props', variant: 'param', kind: 32768, type: props }] }],
  });

  const alias = (id: number, name: string, type: TdType, typeParameters?: TdReflection[]): TdReflection =>
    ({ id, name, type, typeParameters, kind: Kind.TypeAlias, variant: 'declaration', sources });
  const parameter = (id: number, name: string, fallback?: TdType): TdReflection =>
    ({ id, name, kind: Kind.TypeParameter, variant: 'typeParam', default: fallback });
  const paramType = (name: string): TdType => ({ type: 'reference', name, refersToTypeParameter: true });

  it('binds generic alias arguments independently for each use', () => {
    const pick = alias(250, 'Selected', react('Pick', to(100, 'ButtonProps'), paramType('K')), [parameter(251, 'K')]);
    const use = (key: string): TdType => ({ ...to(250, 'Selected'), typeArguments: [{ type: 'literal', value: key }] });
    const props: TdType = { type: 'intersection', types: [use('label'), use('onClick')] };
    expect([...readTypedoc(project(pick, fn(300, props)), 0).component('Thing', FILE)!.props.keys()]).toEqual(['label', 'onClick']);
  });

  it('expands a generic alias nested inside a different instantiation of itself', () => {
    const same = alias(250, 'Same', paramType('T'), [parameter(251, 'T')]);
    const use = (type: TdType): TdType => ({ ...to(250, 'Same'), typeArguments: [type] });
    const props = use(use(to(100, 'ButtonProps')));
    expect(readTypedoc(project(same, fn(300, props)), 0).component('Thing', FILE)?.props.get('label')?.description).toBe('The text.');
  });

  it('resolves class base defaults through earlier parameters', () => {
    const base: TdReflection = {
      id: 250, name: 'Base', variant: 'declaration', kind: Kind.Class, sources,
      typeParameters: [parameter(251, 'T'), parameter(252, 'P', paramType('T'))],
      extendedTypes: [react('Component', paramType('P'))],
    };
    const component: TdReflection = {
      id: 300, name: 'Thing', variant: 'declaration', kind: Kind.Class, sources,
      extendedTypes: [{ ...to(250, 'Base'), typeArguments: [to(100, 'ButtonProps')] }],
    };
    expect(readTypedoc(project(base, component), 0).component('Thing', FILE)?.props.get('label')?.description).toBe('The text.');
  });

  it('reads a generic handle alias from its declared members', () => {
    const handle = alias(250, 'Handle', object(252, [prop(253, 'reset', 'Resets the control.')]), [parameter(251, 'T')]);
    const ref = react('RefAttributes', react('Ref', { ...to(250, 'Handle'), typeArguments: [to(100, 'ButtonProps')] }));
    const docs = readTypedoc(project(handle, fn(300, ref)), 0).component('Thing', FILE)!;
    expect([...docs.members.keys()]).toEqual(['reset']);
  });

  it('reads the selected member of an indexed identity map', () => {
    const models = object(260, [{ ...prop(261, 'dialog', 'The outer member.'), type: to(100, 'ButtonProps') }]);
    const map = alias(250, 'Identity', {
      type: 'mapped', parameter: 'K', parameterType: { type: 'typeOperator', operator: 'keyof', target: models },
      templateType: { type: 'indexedAccess', objectType: models, indexType: paramType('K') },
    });
    const props: TdType = { type: 'indexedAccess', objectType: to(250, 'Identity'), indexType: { type: 'literal', value: 'dialog' } };
    const docs = readTypedoc(project(map, fn(300, props)), 0).component('Thing', FILE)!;
    expect(docs.props.get('label')?.description).toBe('The text.');
    expect(docs.props.has('dialog')).toBe(false);
  });

  it('reads the props of a component wrapped in memo', () => {
    const memo: TdReflection = {
      id: 200,
      name: 'Thing',
      variant: 'declaration',
      kind: 32,
      sources,
      type: react('MemoExoticComponent', {
        type: 'reflection',
        declaration: {
          id: 201,
          name: '__type',
          variant: 'declaration',
          kind: 65536,
          signatures: [{ id: 202, name: '__type', variant: 'signature', kind: 4096, parameters: [{ id: 203, name: 'props', variant: 'param', kind: 32768, type: to(100, 'ButtonProps') }] }],
        },
      }),
    };
    expect(readTypedoc(project(memo), 0).component('Thing', FILE)?.props.get('label')).toEqual({ description: 'The text.' });
  });

  it('reads a prop redeclared beside Omit as its own, and leaves out what Omit drops and Pick does not take', () => {
    const props: TdType = {
      type: 'intersection',
      types: [react('Omit', to(100, 'ButtonProps'), { type: 'literal', value: 'onClick' }), object(301, [prop(302, 'onClick', 'Fires with the row id.')])],
    };
    const omitted = readTypedoc(project(fn(300, props)), 0).component('Thing', FILE)!;
    expect(omitted.props.get('onClick')).toEqual({ description: 'Fires with the row id.' });
    expect(omitted.props.get('label')).toEqual({ description: 'The text.' });
    const keys = { type: 'union', types: [{ type: 'literal', value: 'label' }] };
    const picked = readTypedoc(project(fn(300, react('Pick', to(100, 'ButtonProps'), keys))), 0).component('Thing', FILE)!;
    expect([...picked.props.keys()]).toEqual(['label']);
  });

  const lit = (value: string): TdType => ({ type: 'literal', value });

  it('reads the props two Picks of one type each take', () => {
    const props: TdType = { type: 'intersection', types: [react('Pick', to(100, 'ButtonProps'), lit('onClick')), react('Pick', to(100, 'ButtonProps'), lit('label'))] };
    const picked = readTypedoc(project(fn(300, props)), 0).component('Thing', FILE)!;
    expect(picked.props.get('onClick')).toEqual({ description: 'Fires on a click.' });
    expect(picked.props.get('label')).toEqual({ description: 'The text.' });
  });

  it("takes what a Pick or Omit keyed by a project type's keyof keeps, and nothing where its keys are unknown", () => {
    const visible: TdReflection = { id: 110, name: 'Visible', variant: 'declaration', kind: 256, sources, children: [prop(111, 'onClick', 'Shown.')] };
    const keyOf = (target: TdType): TdType => ({ type: 'typeOperator', operator: 'keyof', target });
    const own = object(311, [prop(312, 'label', 'A number.')]);
    const picked = (keys: TdType) =>
      readTypedoc(project(visible, fn(300, { type: 'intersection', types: [react('Pick', to(100, 'ButtonProps'), keys), own] })), 0).component('Thing', FILE)!;
    const byKeyof = picked(keyOf(to(110, 'Visible')));
    expect([...byKeyof.props.keys()]).toEqual(['onClick', 'label']);
    expect(byKeyof.props.get('label')).toEqual({ description: 'A number.' });
    const unknown = picked(keyOf(react('HTMLAttributes')));
    expect([...unknown.props.keys()]).toEqual(['label']);
    expect(unknown.props.get('label')).toEqual({ description: 'A number.' });
  });

  it.each([
    ['union', 'Pick', ['label']],
    ['union', 'Omit', ['onClick']],
    ['intersection', 'Pick', ['onClick', 'label']],
    ['intersection', 'Omit', []],
  ])('uses the keys of a %s alias in %s', (kind, utility, names) => {
    const keys = alias(250, 'Keys', {
      type: kind,
      types: [object(251, [prop(252, 'label', 'Label.')]), object(253, [prop(254, 'label', 'Label.'), prop(255, 'onClick', 'Click.')])],
    });
    const props = react(utility, to(100, 'ButtonProps'), { type: 'typeOperator', operator: 'keyof', target: to(250, 'Keys') });
    expect([...readTypedoc(project(keys, fn(300, props)), 0).component('Thing', FILE)!.props.keys()]).toEqual(names);
  });

  it("reads a ref handle an Omit drops as no handle of the component's", () => {
    const focusOn = (id: number, name: string, text: string): TdReflection => ({
      id,
      name,
      variant: 'declaration',
      kind: 128,
      sources,
      children: [
        {
          id: id + 1,
          name: 'focus',
          variant: 'declaration',
          kind: 2048,
          signatures: [{ id: id + 2, name: 'focus', variant: 'signature', kind: 4096, comment: said(text), type: { type: 'intrinsic', name: 'void' } }],
        },
      ],
    });
    const forwarded: TdType = { type: 'intersection', types: [to(100, 'ButtonProps'), react('RefAttributes', to(410, 'OldHandle'))] };
    const props: TdType = { type: 'intersection', types: [react('Omit', forwarded, lit('ref')), react('RefAttributes', to(420, 'NewHandle'))] };
    const thing = readTypedoc(project(focusOn(410, 'OldHandle', 'Old.'), focusOn(420, 'NewHandle', 'New.'), fn(300, props)), 0).component('Thing', FILE)!;
    expect(thing.members.get('focus')?.description).toBe('New.');
    expect(thing.props.get('label')).toEqual({ description: 'The text.' });
  });

  it('reads an indexed-access props type from the member its key names, not the container', () => {
    const panel = object(321, [prop(322, 'title', "The panel's title.")]);
    const settings: TdReflection = {
      id: 320,
      name: 'Settings',
      variant: 'declaration',
      kind: 256,
      sources,
      children: [prop(323, 'title', "The app's title."), { ...prop(324, 'panel', 'The panel.'), type: panel }],
    };
    const props: TdType = { type: 'indexedAccess', objectType: to(320, 'Settings'), indexType: lit('panel') };
    const thing = readTypedoc(project(settings, fn(300, props)), 0).component('Thing', FILE)!;
    expect([...thing.props.keys()]).toEqual(['title']);
    expect(thing.props.get('title')).toEqual({ description: "The panel's title." });
    const unknown: TdType = { type: 'indexedAccess', objectType: to(320, 'Settings'), indexType: { type: 'intrinsic', name: 'string' } };
    expect(readTypedoc(project(settings, fn(300, unknown)), 0).component('Thing', FILE)!.props.size).toBe(0);
  });

  const keyed = (parameterType: TdType, nameType?: TdType): TdType => ({
    type: 'mapped',
    parameter: 'K',
    parameterType,
    ...(nameType ? { nameType } : {}),
    templateType: { type: 'indexedAccess', objectType: to(100, 'ButtonProps'), indexType: { type: 'reference', name: 'K', refersToTypeParameter: true } },
  });
  const keysOfButton: TdType = { type: 'typeOperator', operator: 'keyof', target: to(100, 'ButtonProps') };

  it("reads a mapped type over a type's keys from that type's members, every key or those it maps", () => {
    const every = readTypedoc(project(fn(300, keyed(keysOfButton))), 0).component('Thing', FILE)!;
    expect(every.props.get('label')).toEqual({ description: 'The text.' });
    expect([...every.props.keys()]).toEqual(['onClick', 'label']);
    const some = readTypedoc(project(fn(300, keyed(lit('label')))), 0).component('Thing', FILE)!;
    expect([...some.props.keys()]).toEqual(['label']);
  });

  it('takes no docs from a mapped type that renames its keys', () => {
    const renamed = keyed(keysOfButton, { type: 'templateLiteral', head: 'data', tail: [] });
    const props: TdType = { type: 'intersection', types: [renamed, object(331, [prop(332, 'label', 'A number.')])] };
    const thing = readTypedoc(project(fn(300, props)), 0).component('Thing', FILE)!;
    expect([...thing.props.keys()]).toEqual(['label']);
    expect(thing.props.get('label')).toEqual({ description: 'A number.' });
  });

  const handle: TdReflection = {
    id: 400,
    name: 'ThingHandle',
    variant: 'declaration',
    kind: 128,
    sources,
    children: [
      {
        id: 401,
        name: 'value',
        variant: 'declaration',
        kind: 262144,
        getSignature: { id: 402, name: 'value', variant: 'signature', kind: 524288, comment: said('The current value.') },
      },
    ],
  };

  it("reads a ref handle's accessor's comment from its get or set signature", () => {
    const props = object(501, [{ id: 502, name: 'ref', variant: 'declaration', kind: 1024, type: react('Ref', to(400, 'ThingHandle')) }]);
    const thing = readTypedoc(project(handle, fn(500, props)), 0).component('Thing', FILE)!;
    expect(thing.members.get('value')).toEqual({ description: 'The current value.' });
  });

  it("reads an inline ref handle's members", () => {
    const focus: TdReflection = {
      id: 511,
      name: 'focus',
      variant: 'declaration',
      kind: 2048,
      signatures: [{ id: 512, name: 'focus', variant: 'signature', kind: 4096, comment: said('Moves focus here.'), type: { type: 'intrinsic', name: 'void' } }],
    };
    const props: TdType = { type: 'intersection', types: [to(100, 'ButtonProps'), react('RefAttributes', object(510, [focus]))] };
    const thing = readTypedoc(project(fn(500, props)), 0).component('Thing', FILE)!;
    expect(thing.members.get('focus')).toEqual({ description: 'Moves focus here.' });
  });

  it("reads every call signature of a ref handle's function-valued property", () => {
    const param = (id: number, name: string, type: string): TdReflection => ({ id, name, variant: 'param', kind: 32768, type: { type: 'intrinsic', name: type } });
    const call = (id: number, name: string, type: string): TdReflection => ({
      id,
      name: '__type',
      variant: 'signature',
      kind: 4096,
      parameters: [param(id + 1, name, type)],
      type: { type: 'intrinsic', name: 'void' },
    });
    const open: TdReflection = {
      id: 521,
      name: 'open',
      variant: 'declaration',
      kind: 1024,
      comment: said('Opens a row.'),
      type: { type: 'reflection', declaration: { id: 522, name: '__type', variant: 'declaration', kind: 65536, signatures: [call(523, 'id', 'string'), call(525, 'index', 'number')] } },
    };
    const props: TdType = { type: 'intersection', types: [to(100, 'ButtonProps'), react('RefAttributes', object(520, [open]))] };
    const thing = readTypedoc(project(fn(500, props)), 0).component('Thing', FILE)!;
    expect(thing.members.get('open')).toEqual({ description: 'Opens a row.' });
  });

  it('reads the props and instance members of a class component', () => {
    const thing: TdReflection = {
      id: 600,
      name: 'Thing',
      variant: 'declaration',
      kind: 128,
      sources,
      extendedTypes: [react('Component', to(100, 'ButtonProps'), { type: 'intrinsic', name: 'any' })],
      children: [
        {
          id: 601,
          name: 'focus',
          variant: 'declaration',
          kind: 2048,
          signatures: [{ id: 602, name: 'focus', variant: 'signature', kind: 4096, comment: said('Moves focus here.'), type: { type: 'intrinsic', name: 'void' } }],
        },
      ],
    };
    const docs = readTypedoc(project(thing), 0).component('Thing', FILE)!;
    expect(docs.props.get('label')).toEqual({ description: 'The text.' });
    expect(docs.members.get('focus')).toEqual({ description: 'Moves focus here.' });
  });

  it("reads a class component's props through a generic base, as the type argument it is given", () => {
    const P: TdType = { type: 'reference', name: 'P', target: 701, refersToTypeParameter: true };
    const base: TdReflection = {
      id: 700,
      name: 'Base',
      variant: 'declaration',
      kind: 128,
      sources,
      typeParameters: [{ id: 701, name: 'P', variant: 'typeParam', kind: 131072 }],
      extendedTypes: [react('Component', P)],
    };
    const mid: TdReflection = {
      id: 720,
      name: 'Mid',
      variant: 'declaration',
      kind: 128,
      sources,
      typeParameters: [{ id: 721, name: 'Q', variant: 'typeParam', kind: 131072 }],
      extendedTypes: [{ type: 'reference', target: 700, name: 'Base', typeArguments: [{ type: 'reference', name: 'Q', target: 721, refersToTypeParameter: true }] }],
    };
    const thing = (extended: TdType): TdReflection => ({ id: 710, name: 'Thing', variant: 'declaration', kind: 128, sources, extendedTypes: [extended] });
    for (const [name, id] of [['Base', 700], ['Mid', 720]] as const) {
      const docs = readTypedoc(project(base, mid, thing({ type: 'reference', target: id, name, typeArguments: [to(100, 'ButtonProps')] })), 0);
      expect(docs.component('Thing', FILE)!.props.get('label')).toEqual({ description: 'The text.' });
    }
  });
});

describe('withTypedoc', () => {
  const live = (): ReadApi => ({
    props: [
      { name: 'label', type: 'string', required: true, description: 'Shown beside the glyph, at each Point.' },
      { name: 'size', type: "'sm' | 'md'", required: false, default: "'lg'" },
      { name: 'loud', type: 'boolean', required: false },
      { name: 'fresh', type: 'number', required: false, description: 'Not built yet.' },
    ],
    inherited: [{ from: 'DomProps', count: 2 }],
    ref: {
      type: 'ChartHandle',
      members: [
        { name: 'toModel', kind: 'method', signature: '(pt: Point) => Point', readonly: false, overloads: ['(points: Point[]) => Point'], overloadRefs: [[{ start: 9, end: 14, type: 'Point' }]] },
        { name: 'width', kind: 'property', signature: 'number', readonly: true },
      ],
    },
    types: { Point: { text: 'interface Point { x: number }' } },
    sources: [CHART],
    component: { name: 'Chart', file: CHART },
  });
  const docs = readTypedoc(project, 1000, href);
  const older = () => 500;

  it("keeps the live rows and types, and takes TypeDoc's comments and page", () => {
    const merged = withTypedoc(live(), docs, older);
    expect(merged.href).toBe('ref:@demo/ui/Chart');
    expect(merged.props.map((p) => p.name)).toEqual(['label', 'size', 'loud', 'fresh']);
    expect(merged.props[0]?.description).toMatch(/\[`Point`\]\(ref:@demo\/ui\/Point\)/);
    expect(merged.props[1]).toEqual({ name: 'size', type: "'sm' | 'md'", required: false, default: "'lg'" });
    expect(merged.props[2]?.deprecated).toBe('use `tone`');
    expect(merged.props[3]?.description).toBe('Not built yet.');
    expect(merged.ref?.members[0]).toEqual({
      name: 'toModel',
      kind: 'method',
      signature: '(pt: Point) => Point',
      readonly: false,
      description: 'Maps a plot point to the model.',
      overloads: ['(points: Point[]) => Point'],
      overloadRefs: [[{ start: 9, end: 14, type: 'Point' }]],
    });
    expect(merged.inherited).toEqual([{ from: 'DomProps', count: 2 }]);
    expect(merged.types).toEqual(live().types);
  });

  it("takes a ref member's deprecation from TypeDoc, as a prop's", () => {
    const deprecating: TypedocDocs = {
      mtime: 1000,
      component: () => ({ props: new Map(), members: new Map([['width', { deprecated: 'use `size`' }]]) }),
    };
    expect(withTypedoc(live(), deprecating, older).ref?.members[1]?.deprecated).toBe('use `size`');
  });

  it('reads the live API alone when a file it was read from changed after the JSON was written', () => {
    expect(withTypedoc(live(), docs, () => 2000)).toEqual(live());
  });

  it('reads the live API alone without a JSON, or where TypeDoc does not document the component', () => {
    expect(withTypedoc(live(), null, older)).toEqual(live());
    const elsewhere = { ...live(), component: { name: 'Chart', file: '/repo/Other.tsx' } };
    expect(withTypedoc(elsewhere, docs, older)).toEqual(elsewhere);
  });
});

describe('typedocSource', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'forge-typedoc-'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('reads nothing while the JSON is absent, and reads it once it is written', () => {
    const file = join(dir, 'typedoc.json');
    const source = typedocSource(file);
    expect(source.docs()).toBeNull();
    copyFileSync(FIXTURE, file);
    expect(source.docs()?.component('Chart', CHART)).not.toBeNull();
  });

  it('reads the JSON again when it is rewritten, and reads nothing from one it cannot parse', () => {
    const file = join(dir, 'typedoc.json');
    copyFileSync(FIXTURE, file);
    const source = typedocSource(file);
    const first = source.docs();
    expect(source.docs()).toBe(first);
    writeFileSync(file, '{ not json');
    utimesSync(file, new Date(), new Date(Date.now() + 5000));
    expect(source.docs()).toBeNull();
  });
});

describe('typeText', () => {
  it('quotes a string literal holding quotes as TypeScript would read it back', () => {
    expect(typeText({ type: 'literal', value: "it's" })).toBe("'it\\'s'");
    expect(typeText({ type: 'literal', value: 'say "hi"' })).toBe(`'say "hi"'`);
  });

  it('groups a function, a conditional, or a union where an operator would otherwise take part of it', () => {
    const fn: TdType = { type: 'reflection', declaration: { id: 1, kind: 0, name: '__type', signatures: [{ id: 2, kind: 0, name: '__type', type: { type: 'intrinsic', name: 'void' } }] } };
    const nul: TdType = { type: 'literal', value: null };
    const a: TdType = { type: 'reference', name: 'A' };
    const b: TdType = { type: 'reference', name: 'B' };
    const cond: TdType = { type: 'conditional', checkType: a, extendsType: b, trueType: a, falseType: b };
    const union: TdType = { type: 'union', types: [a, b] };
    const obj: TdType = { type: 'reflection', declaration: { id: 3, kind: 0, name: '__type', children: [{ id: 4, kind: 0, name: 'x', type: a }] } };
    expect(typeText({ type: 'union', types: [fn, nul] })).toBe('(() => void) | null');
    expect(typeText({ type: 'union', types: [cond, nul] })).toBe('(A extends B ? A : B) | null');
    expect(typeText({ type: 'intersection', types: [fn, a] })).toBe('(() => void) & A');
    expect(typeText({ type: 'typeOperator', operator: 'keyof', target: union })).toBe('keyof (A | B)');
    expect(typeText({ type: 'indexedAccess', objectType: union, indexType: { type: 'literal', value: 'k' } })).toBe("(A | B)['k']");
    expect(typeText({ type: 'union', types: [obj, nul] })).toBe('{ x: A } | null');
  });

  it('groups a conditional checked or extended by a conditional, and a function it checks', () => {
    const a: TdType = { type: 'reference', name: 'A' };
    const b: TdType = { type: 'reference', name: 'B' };
    const fn: TdType = { type: 'reflection', declaration: { id: 1, kind: 0, name: '__type', signatures: [{ id: 2, kind: 0, name: '__type', type: a }] } };
    const cond: TdType = { type: 'conditional', checkType: a, extendsType: b, trueType: a, falseType: b };
    const of = (checkType: TdType, extendsType: TdType): TdType => ({ type: 'conditional', checkType, extendsType, trueType: a, falseType: b });
    expect(typeText(of(cond, b))).toBe('(A extends B ? A : B) extends B ? A : B');
    expect(typeText(of(a, cond))).toBe('A extends (A extends B ? A : B) ? A : B');
    expect(typeText(of(fn, b))).toBe('(() => A) extends B ? A : B');
    expect(typeText(of(a, fn))).toBe('A extends () => A ? A : B');
  });

  it('groups a union or a function that is an optional tuple element', () => {
    const union: TdType = { type: 'union', types: [{ type: 'intrinsic', name: 'number' }, { type: 'literal', value: null }] };
    const str: TdType = { type: 'intrinsic', name: 'string' };
    expect(typeText({ type: 'tuple', elements: [str, { type: 'optional', elementType: union }] })).toBe('[string, (number | null)?]');
    expect(typeText({ type: 'tuple', elements: [str, { type: 'optional', elementType: str }] })).toBe('[string, string?]');
  });

  it('prints a mapped type with its modifiers and its as clause', () => {
    const k: TdType = { type: 'reference', name: 'K' };
    const keys: TdType = { type: 'typeOperator', operator: 'keyof', target: { type: 'reference', name: 'T' } };
    const value: TdType = { type: 'indexedAccess', objectType: { type: 'reference', name: 'T' }, indexType: k };
    const mapped = (extra: Partial<TdType>): TdType => ({ type: 'mapped', parameter: 'K', parameterType: keys, templateType: value, ...extra });
    expect(typeText(mapped({ optionalModifier: '+' }))).toBe('{ [K in keyof T]?: T[K] }');
    expect(typeText(mapped({ readonlyModifier: '-', optionalModifier: '-' }))).toBe('{ -readonly [K in keyof T]-?: T[K] }');
    expect(typeText(mapped({ readonlyModifier: '+' }))).toBe('{ readonly [K in keyof T]: T[K] }');
    const renamed: TdType = { type: 'templateLiteral', head: 'on', tail: [[k, '']] };
    expect(typeText(mapped({ nameType: renamed }))).toBe('{ [K in keyof T as `on${K}`]: T[K] }');
  });

  it("escapes a backtick, a backslash and a `${` in a template literal type's text", () => {
    const str: TdType = { type: 'intrinsic', name: 'string' };
    const t: TdType = { type: 'templateLiteral', head: 'a`b', tail: [[str, '\\${c']] };
    expect(typeText(t)).toBe('`a\\`b${string}\\\\\\${c`');
  });

  it("escapes a carriage return in a template literal type's text, which a source file would read as a newline", () => {
    const t: TdType = { type: 'templateLiteral', head: 'line', tail: [[{ type: 'intrinsic', name: 'string' }, '\r']] };
    expect(typeText(t)).toBe('`line${string}\\r`');
  });

  it("prints a signature's type parameters with their constraints and defaults", () => {
    const t: TdType = { type: 'reference', name: 'T' };
    const str: TdType = { type: 'intrinsic', name: 'string' };
    const signature = {
      id: 1,
      kind: 4096,
      name: 'pick',
      typeParameters: [{ id: 2, kind: 131072, name: 'T', type: str, default: { type: 'literal', value: 'a' } }],
      parameters: [{ id: 3, kind: 32768, name: 'key', type: t }],
      type: t,
    };
    expect(typeText({ type: 'reflection', declaration: { id: 0, kind: 65536, name: '__type', signatures: [signature] } })).toBe("<T extends string = 'a'>(key: T) => T");
  });

  it("prints an object type's readonly members as readonly", () => {
    const a: TdType = { type: 'reference', name: 'A' };
    const child = { id: 2, kind: 1024, name: 'x', type: a, flags: { isReadonly: true, isOptional: true } };
    expect(typeText({ type: 'reflection', declaration: { id: 1, kind: 65536, name: '__type', children: [child] } })).toBe('{ readonly x?: A }');
  });

  it("prints an object type's index signatures, methods, accessors, and call signatures", () => {
    const str: TdType = { type: 'intrinsic', name: 'string' };
    const num: TdType = { type: 'intrinsic', name: 'number' };
    const unknown: TdType = { type: 'intrinsic', name: 'unknown' };
    const voidType: TdType = { type: 'intrinsic', name: 'void' };
    const param = (name: string, type: TdType) => ({ id: 9, kind: 32768, name, type });
    const index = { id: 2, kind: 8192, name: '__index', parameters: [param('key', str)], type: num };
    const onlyIndex: TdType = { type: 'reflection', declaration: { id: 1, kind: 65536, name: '__type', indexSignatures: [index] } };
    expect(typeText(onlyIndex)).toBe('{ [key: string]: number }');
    const method = { id: 3, kind: 2048, name: 'onChange', signatures: [{ id: 4, kind: 4096, name: 'onChange', parameters: [param('value', str)], type: voidType }] };
    const getter = { id: 5, kind: 262144, name: 'size', getSignature: { id: 6, kind: 524288, name: 'size', type: num } };
    const mixed = { id: 1, kind: 65536, name: '__type', children: [method, getter], indexSignatures: [{ ...index, type: unknown }] };
    expect(typeText({ type: 'reflection', declaration: mixed })).toBe(
      '{ [key: string]: unknown; onChange(value: string): void; readonly size: number }',
    );
    const call = { id: 7, kind: 4096, name: '__call', parameters: [param('x', num)], type: str };
    const callable = { id: 1, kind: 65536, name: '__type', signatures: [call], children: [{ id: 8, kind: 1024, name: 'id', type: str }] };
    expect(typeText({ type: 'reflection', declaration: callable })).toBe('{ (x: number): string; id: string }');
  });

  it('quotes a member name that is not an identifier, and leaves a number or a computed name as written', () => {
    const str: TdType = { type: 'intrinsic', name: 'string' };
    const member = (name: string, extra = {}) => ({ id: 2, kind: 1024, name, type: str, ...extra });
    const method = { id: 3, kind: 2048, name: 'on-change', signatures: [{ id: 4, kind: 4096, name: 'on-change', type: str }] };
    const children = [member('data-id'), member('id'), member('0'), member('[iterator]'), member('[a-b]'), member('[0]'), member("it's", { flags: { isOptional: true } }), method];
    expect(typeText({ type: 'reflection', declaration: { id: 1, kind: 65536, name: '__type', children } })).toBe(
      "{ 'data-id': string; id: string; 0: string; [iterator]: string; '[a-b]': string; '[0]': string; 'it\\'s'?: string; 'on-change'(): string }",
    );
  });

  it("prints an accessor pair whose setter takes another type as a getter and a setter, and a matching pair as a property", () => {
    const num: TdType = { type: 'intrinsic', name: 'number' };
    const wide: TdType = { type: 'union', types: [{ type: 'intrinsic', name: 'string' }, num] };
    const accessor = (setType: TdType) => ({
      id: 2,
      kind: 262144,
      name: 'value',
      getSignature: { id: 3, kind: 524288, name: 'value', type: num },
      setSignature: { id: 4, kind: 1048576, name: 'value', parameters: [{ id: 5, kind: 32768, name: 'input', type: setType }], type: { type: 'intrinsic', name: 'void' } },
    });
    const of = (setType: TdType): TdType => ({ type: 'reflection', declaration: { id: 1, kind: 65536, name: '__type', children: [accessor(setType)] } });
    expect(typeText(of(wide))).toBe('{ get value(): number; set value(input: string | number) }');
    expect(typeText(of(num))).toBe('{ value: number }');
    const { getSignature: _, ...setOnly } = accessor(num);
    expect(typeText({ type: 'reflection', declaration: { id: 1, kind: 65536, name: '__type', children: [setOnly] } })).toBe('{ set value(input: number) }');
  });

  it('prints a construct signature with its new', () => {
    const foo: TdType = { type: 'reference', name: 'Foo' };
    const construct = { id: 2, kind: 16384, name: '__type', parameters: [{ id: 3, kind: 32768, name: 'x', type: { type: 'intrinsic', name: 'number' } }], type: foo };
    expect(typeText({ type: 'reflection', declaration: { id: 1, kind: 65536, name: '__type', signatures: [construct] } })).toBe('new (x: number) => Foo');
    const two = { id: 1, kind: 65536, name: '__type', signatures: [construct, { ...construct, parameters: [] }] };
    expect(typeText({ type: 'reflection', declaration: two })).toBe('{ new (x: number): Foo; new (): Foo }');
  });

  it('prints an inferred type with its infer, and its constraint', () => {
    const t: TdType = { type: 'reference', name: 'T' };
    const u: TdType = { type: 'reference', name: 'U' };
    const never: TdType = { type: 'intrinsic', name: 'never' };
    const arrayOf = (arg: TdType): TdType => ({ type: 'reference', name: 'Array', typeArguments: [arg] });
    const infer: TdType = { type: 'inferred', name: 'U' };
    expect(typeText({ type: 'conditional', checkType: t, extendsType: arrayOf(infer), trueType: u, falseType: never })).toBe(
      'T extends Array<infer U> ? U : never',
    );
    const bounded: TdType = { type: 'inferred', name: 'U', constraint: { type: 'intrinsic', name: 'string' } };
    expect(typeText({ type: 'conditional', checkType: t, extendsType: arrayOf(bounded), trueType: u, falseType: never })).toBe(
      'T extends Array<infer U extends string> ? U : never',
    );
  });

  it('groups a constrained infer where a postfix or an operator would otherwise take its constraint', () => {
    const t: TdType = { type: 'reference', name: 'T' };
    const u: TdType = { type: 'reference', name: 'U' };
    const never: TdType = { type: 'intrinsic', name: 'never' };
    const bounded: TdType = { type: 'inferred', name: 'U', constraint: { type: 'intrinsic', name: 'string' } };
    expect(typeText({ type: 'conditional', checkType: t, extendsType: { type: 'array', elementType: bounded }, trueType: u, falseType: never })).toBe(
      'T extends (infer U extends string)[] ? U : never',
    );
    expect(typeText({ type: 'union', types: [bounded, { type: 'intrinsic', name: 'number' }] })).toBe('(infer U extends string) | number');
    expect(typeText({ type: 'array', elementType: { type: 'inferred', name: 'U' } })).toBe('(infer U)[]');
  });
});

describe('markdownOf', () => {
  it('encodes the parentheses and spaces in a link address, so a markdown link ends where its address does', () => {
    const link = (target: string) => [{ kind: 'inline-tag', tag: '@linkplain', text: 'the guide', target }];
    const linker = { index: { exportOf: new Map() }, href: undefined } as unknown as Parameters<typeof markdownOf>[1];
    expect(markdownOf(link('https://example.com/guide)'), linker)).toBe('[the guide](https://example.com/guide%29)');
    expect(markdownOf(link('https://example.com/a (b)'), linker)).toBe('[the guide](https://example.com/a%20%28b%29)');
  });

  it("keeps a link whole and its label's words intact, whatever brackets or backticks it holds", () => {
    const linker = { index: { exportOf: new Map() }, href: undefined } as unknown as Parameters<typeof markdownOf>[1];
    const read = (tag: string, text: string) =>
      parseInline(markdownOf([{ kind: 'inline-tag', tag, text, target: 'https://example.com' }, { kind: 'text', text: ' or `null`' }], linker));
    const linked = (...children: InlineToken[]) => [
      { type: 'link', href: 'https://example.com', children },
      { type: 'text', text: ' or ' },
      { type: 'code', text: 'null' },
    ];
    expect(read('@linkplain', 'array[T')).toEqual(linked({ type: 'text', text: 'array[T' }));
    expect(read('@linkplain', 'a`b')).toEqual(linked({ type: 'text', text: 'a`b' }));
    expect(read('@link', 'a`b')).toEqual(linked({ type: 'text', text: 'a`b' }));
    expect(read('@link', 'array[T')).toEqual(linked({ type: 'code', text: 'array[T' }));
    expect(read('@linkcode', 'the `items[0]` entry')).toEqual(linked({ type: 'code', text: 'the items[0] entry' }));
    expect(read('@linkcode', 'a`b')).toEqual(linked({ type: 'code', text: 'a' }, { type: 'text', text: '`' }, { type: 'code', text: 'b' }));
    for (const tag of ['@link', '@linkplain']) {
      expect(read(tag, 'the `items[0]` entry')).toEqual(
        linked({ type: 'text', text: 'the ' }, { type: 'code', text: 'items[0]' }, { type: 'text', text: ' entry' }),
      );
    }
  });
});
