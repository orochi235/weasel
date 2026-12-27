// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { indexProject, Kind, type TdReflection } from './json';
import { markdownOf } from './print';

const linkTo = (project: TdReflection, target: number): string =>
  markdownOf([{ kind: 'inline-tag', tag: '@link', text: 'it', target }], {
    index: indexProject(project),
    href: (to) => `${to.kind}:${[...to.modules, ...(to.kind === 'module' ? [] : [to.name])].join('/')}`,
  });

describe('a link by reflection id', () => {
  it('reaches a documented namespace', () => {
    const project: TdReflection = {
      id: 0,
      name: 'docs',
      kind: 1,
      children: [{ id: 1, name: 'Widgets', variant: 'declaration', kind: Kind.Namespace, children: [{ id: 2, name: 'Dial', variant: 'declaration', kind: Kind.Function }] }],
    };
    expect(linkTo(project, 1)).toBe('[`it`](namespace:Widgets)');
    expect(linkTo(project, 2)).toBe('[`it`](export:Widgets.Dial)');
  });

  it('reaches an entry point, by the names of the modules down to it', () => {
    const project: TdReflection = {
      id: 0,
      name: 'docs',
      kind: 1,
      children: [{ id: 1, name: '@demo/ui', variant: 'declaration', kind: Kind.Module, children: [{ id: 2, name: 'charts', variant: 'declaration', kind: Kind.Module }] }],
    };
    expect(linkTo(project, 1)).toBe('[`it`](module:@demo/ui)');
    expect(linkTo(project, 2)).toBe('[`it`](module:@demo/ui/charts)');
  });

  it('reaches what a re-export names, through a chain of them', () => {
    const project: TdReflection = {
      id: 0,
      name: 'docs',
      kind: 1,
      children: [
        { id: 10, name: 'index', variant: 'declaration', kind: Kind.Module, children: [{ id: 11, name: 'Dial', variant: 'declaration', kind: Kind.Function }] },
        { id: 20, name: 'extra', variant: 'declaration', kind: Kind.Module, children: [{ id: 21, name: 'Knob', variant: 'reference', kind: 4194304, target: 31 }] },
        { id: 30, name: 'more', variant: 'declaration', kind: Kind.Module, children: [{ id: 31, name: 'Dial', variant: 'reference', kind: 4194304, target: 11 }] },
      ],
    };
    expect(linkTo(project, 31)).toBe('[`it`](export:index/Dial)');
    expect(linkTo(project, 21)).toBe('[`it`](export:index/Dial)');
    const { byId } = indexProject(project);
    expect([byId.get(31)?.id, byId.get(21)?.id]).toEqual([11, 11]);
  });

  it('reaches a member of an object type a type operator takes', () => {
    const operand: TdReflection = { id: 3, name: '__type', variant: 'declaration', kind: 65536, children: [{ id: 4, name: 'size', variant: 'declaration', kind: 1024 }] };
    const project: TdReflection = {
      id: 0,
      name: 'docs',
      kind: 1,
      children: [{ id: 1, name: 'Keys', variant: 'declaration', kind: Kind.TypeAlias, type: { type: 'typeOperator', operator: 'keyof', target: { type: 'reflection', declaration: operand } } }],
    };
    expect(linkTo(project, 4)).toBe('[`it`](export:Keys)');
  });
});
