import { render } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { readModuleCss } from '../../../testing/readModuleCss';
import { Subpanel } from '../panel/Subpanel';
import s from '../Properties.module.css';
import { PropertyGroup } from './PropertyGroup';
import { PropertyField } from '../PropertyField';
import { PropertyList } from './PropertyList';
import { PropertyPanel } from '../panel/PropertyPanel';
import { PropertyRow } from '../row/PropertyRow';
import { type PropertyMetricProps } from './metrics';

// The CSS-module proxy answers to any key, so `s.spacingTight` resolves whether
// or not a rule defines it — a class assertion alone proves only that the
// component asked for the key. Read from disk instead, so the other tests here
// stand on a rule that exists. `?raw` does not get past the proxy; vitest runs
// from the repo root, so the path is relative to it.
const sheet = readModuleCss(
  resolve(process.cwd(), 'packages/ui/src/components/Properties/Properties.module.css'),
);

// A group draws as a MotifFrame, so the metrics that size its box are read there.
const frameSheets = ['MotifFrame/MotifFrame.module.css', 'MotifFrame/motifs/rule.module.css', 'MotifFrame/motifs/sheet.module.css']
  .map((file) => readFileSync(resolve(process.cwd(), 'packages/ui/src/components', file), 'utf8'))
  .join('');

describe('spacing and align classes', () => {
  it('defines a rule for every class the components ask for', () => {
    for (const name of [
      'spacingTight',
      'spacingNormal',
      'spacingLoose',
      'alignStart',
      'alignCenter',
      'alignEnd',
      'alignBaseline',
      'rowBlock',
      'listOneUp',
      'groupOneUp',
    ]) {
      expect(sheet, `.${name} has no rule`).toMatch(new RegExp(`\\.${name}[\\s.,{]`));
    }
  });

  it('reads every container metric from a custom property', () => {
    // The gap this closes: a consumer moving spacing from outside the module.
    // A literal here is a metric that can only be reached by selector surgery.
    for (const token of [
      '--wzl-prop-panel-pad',
      '--wzl-prop-panel-title-gap',
      '--wzl-prop-row-gap',
      '--wzl-prop-column-gap',
      '--wzl-prop-group-pad',
      '--wzl-prop-group-title-gap',
      '--wzl-prop-subpanel-row-gap',
      '--wzl-prop-field-h',
      '--wzl-prop-field-pad-x',
      '--wzl-prop-row-align',
      '--wzl-prop-row-align-content',
      '--wzl-prop-row-align-text',
    ]) {
      expect(`${sheet}${frameSheets}`, `${token} is never read`).toContain(`var(${token},`);
    }
  });

  it("states in spacing='normal' the value each metric falls back to when unset", () => {
    // `normal` is how an inner container goes back to the default, so it must be the default.
    const normal = /\.spacingNormal\s*\{([^}]*)\}/.exec(sheet)?.[1] ?? '';
    const stated = [...normal.matchAll(/(--wzl-prop-[\w-]+):\s*([^;]+);/g)];
    expect(stated.length).toBeGreaterThan(0);
    for (const [, token, value] of stated) {
      for (const fallback of fallbacksOf(`${sheet}${frameSheets}`, token)) {
        expect(value.trim(), `${token}'s fallback`).toBe(fallback);
      }
    }
  });
});

/** Every fallback written for `token` in `css`: the rest of each `var(<token>, …)`, to its closing parenthesis. */
function fallbacksOf(css: string, token: string): string[] {
  const out: string[] = [];
  const open = `var(${token},`;
  for (let at = css.indexOf(open); at !== -1; at = css.indexOf(open, at + 1)) {
    let depth = 1;
    let end = at + open.length;
    for (; depth > 0 && end < css.length; end++) {
      if (css[end] === '(') depth++;
      else if (css[end] === ')') depth--;
    }
    out.push(css.slice(at + open.length, end - 1).trim());
  }
  return out;
}

describe('container metric props', () => {
  const containers: ReadonlyArray<
    readonly [string, (m: PropertyMetricProps & { className?: string }) => ReactNode, string]
  > = [
    ['PropertyPanel', (m) => <PropertyPanel {...m}>child</PropertyPanel>, s.panel],
    ['PropertyList', (m) => <PropertyList {...m}>child</PropertyList>, s.list],
    ['Subpanel', (m) => <Subpanel {...m} title="T">child</Subpanel>, s.subpanel],
    ['PropertyGroup', (m) => <PropertyGroup {...m} title="T">child</PropertyGroup>, s.group],
  ];

  for (const [name, renderContainer, baseClass] of containers) {
    it(`${name} takes spacing and align`, () => {
      const { container } = render(renderContainer({ spacing: 'tight', align: 'start' }));
      const el = container.querySelector(`.${baseClass}`);
      expect(el).not.toBeNull();
      expect(el?.className).toContain(s.spacingTight);
      expect(el?.className).toContain(s.alignStart);
    });

    it(`${name} keeps a consumer className alongside them`, () => {
      const { container } = render(renderContainer({ spacing: 'loose', className: 'mine' }));
      const el = container.querySelector(`.${baseClass}`);
      expect(el?.className).toContain('mine');
      expect(el?.className).toContain(s.spacingLoose);
    });

    it(`${name} carries neither class when neither prop is passed`, () => {
      const { container } = render(renderContainer({}));
      const el = container.querySelector(`.${baseClass}`);
      expect(el?.className).not.toContain(s.spacingNormal);
      expect(el?.className).not.toContain(s.alignCenter);
    });
  }
});

describe('one-up packing', () => {
  it('gives a color row the full width, which the other packings do not', () => {
    const swatch = <PropertyField kind="color" label="Fill" value="#ffffff" onChange={() => {}} />;
    const { container: oneUp } = render(<PropertyList pack="one-up">{swatch}</PropertyList>);
    const { container: autoColor } = render(<PropertyList>{swatch}</PropertyList>);

    expect(oneUp.querySelector(`.${s.list}`)?.className).toContain(s.listOneUp);
    expect(autoColor.querySelector(`.${s.list}`)?.className).not.toContain(s.listOneUp);
    // jsdom resolves no grid, so the rule itself is checked in the stylesheet.
    expect(sheet).toMatch(/\.listOneUp > \* \{\s*grid-column: 1 \/ -1;/);
  });

  it('does the same inside a group', () => {
    const { container } = render(
      <PropertyGroup title="T" pack="one-up">
        <PropertyField kind="color" label="Fill" value="#ffffff" onChange={() => {}} />
      </PropertyGroup>,
    );
    expect(container.querySelector(`.${s.groupBody}`)?.className).toContain(s.groupOneUp);
    expect(sheet).toMatch(/\.groupBody\.groupOneUp > \* \{\s*grid-column: 1 \/ -1;/);
  });

  it('packs a group nested in another by its own packing alone', () => {
    const { container } = render(
      <PropertyGroup title="Outer">
        <PropertyGroup title="Inner" pack="pairs">
          <PropertyField kind="number" label="X" value={0} onChange={() => {}} />
        </PropertyGroup>
      </PropertyGroup>,
    );
    const [outer, inner] = container.querySelectorAll(`.${s.groupBody}`);
    expect(outer.className).not.toContain(s.groupPairs);
    expect(inner.className).toContain(s.groupPairs);
    // A descendant combinator between a group and its body would reach the body of a group nested in it.
    expect(sheet).not.toMatch(/\.group[\w:().-]*\s+\.groupBody/);
  });
});

describe('layout across row variants', () => {
  it('stacks the default variant and leaves the color and checkbox rows inline', () => {
    const { container } = render(
      <>
        <PropertyRow label="A">
          <input type="text" readOnly value="" />
        </PropertyRow>
        <PropertyField kind="color" label="B" value="#ffffff" onChange={() => {}} />
        <PropertyField kind="boolean" label="C" value={false} onChange={() => {}} />
      </>,
    );
    for (const row of container.querySelectorAll(`.${s.row}`)) {
      expect(row.className).not.toContain(s.rowInline);
      expect(row.className).not.toContain(s.rowBlock);
    }
  });

  it('gives the default variant an inline class and the other two a block one', () => {
    const { container } = render(
      <>
        <PropertyRow label="A" layout="inline">
          <input type="text" readOnly value="" />
        </PropertyRow>
        <PropertyRow label="A2" layout="block">
          <input type="text" readOnly value="" />
        </PropertyRow>
        <PropertyField kind="color" label="B" value="#ffffff" onChange={() => {}} layout="block" />
        <PropertyField kind="color" label="B2" value="#ffffff" onChange={() => {}} layout="inline" />
        <PropertyField kind="boolean" label="C" value={false} onChange={() => {}} layout="block" />
        <PropertyField kind="boolean" label="C2" value={false} onChange={() => {}} layout="inline" />
      </>,
    );
    const cls = (label: string) =>
      [...container.querySelectorAll(`.${s.row}`)].find((r) => r.textContent === label)?.className;

    expect(cls('A')).toContain(s.rowInline);
    expect(cls('A2')).not.toContain(s.rowBlock);
    expect(cls('B')).toContain(s.rowBlock);
    expect(cls('B2')).not.toContain(s.rowInline);
    expect(cls('C')).toContain(s.rowBlock);
    expect(cls('C2')).not.toContain(s.rowInline);
  });

  it('lets a single color row align itself without a container', () => {
    const { container } = render(
      <PropertyField kind="color" label="B" value="#ffffff" onChange={() => {}} align="start" />,
    );
    expect(container.querySelector(`.${s.rowColor}`)?.className).toContain(s.alignStart);
  });
});
