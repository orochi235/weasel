// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { indexProject, Kind, type TdReflection } from './json';
import { markdownOf } from './print';

const linkTo = (project: TdReflection, target: number): string =>
  markdownOf([{ kind: 'inline-tag', tag: '@link', text: 'it', target }], {
    index: indexProject(project),
    href: ({ modules, name }) => `ref:${[...modules, name].join('/')}`,
  });

describe('a link by reflection id', () => {
  it('reaches a documented namespace', () => {
    const project: TdReflection = {
      id: 0,
      name: 'docs',
      kind: 1,
      children: [{ id: 1, name: 'Widgets', variant: 'declaration', kind: Kind.Namespace, children: [{ id: 2, name: 'Dial', variant: 'declaration', kind: Kind.Function }] }],
    };
    expect(linkTo(project, 1)).toBe('[`it`](ref:Widgets)');
    expect(linkTo(project, 2)).toBe('[`it`](ref:Widgets.Dial)');
  });
});
