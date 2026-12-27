import type { ThemeDefinition } from '@weasel-js/theme';
import { describe, expect, it } from 'vitest';
import { lookupOf, spaced } from './fixtures';
import { scaleTable } from './scales';

describe('scaleTable', () => {
  it('gives one column per value of each axis the scale varies on', () => {
    expect(scaleTable(spaced, lookupOf(spaced), 'space')).toEqual({
      steps: ['xs', 'sm', 'md'],
      columns: [
        { label: 'density=comfortable', selection: { density: 'comfortable' }, values: { xs: '4px', sm: '8px', md: '12px' } },
        { label: 'density=compact', selection: { density: 'compact' }, values: { xs: '4px', sm: '7px', md: '10px' } },
      ],
      issues: [],
    });
  });

  it('shows the value a pinned reference resolves to in each column, not the reference', () => {
    const pinned: ThemeDefinition = { ...spaced, pins: { 'space-sm': { value: '{space-md}', type: 'dimension' } } };
    const columns = scaleTable(pinned, lookupOf(pinned), 'space').columns;
    expect(columns.map((c) => c.values.sm)).toEqual(['12px', '10px']);
  });

  it('gives a single column to a scale that varies on nothing', () => {
    const flat: ThemeDefinition = { ...spaced, scales: { space: { steps: ['xs', 'sm'], base: 4, ratio: 2 } } };
    expect(scaleTable(flat, lookupOf(flat), 'space').columns).toEqual([{ label: 'value', selection: {}, values: { xs: '4px', sm: '8px' } }]);
  });

  it("leaves out a step a child's component replaced, which the scale does not make", () => {
    const kid: ThemeDefinition = { name: 'kid', extends: 'spaced', components: { 'space-md': { value: '99px', type: 'dimension' } } };
    const table = scaleTable(kid, lookupOf(spaced, kid), 'space');
    expect(table.steps).toEqual(['xs', 'sm']);
    expect(table.columns.every((c) => !Object.hasOwn(c.values, 'md'))).toBe(true);
  });

  describe('with every step pinned flat, so no final value depends on an axis', () => {
    const valuesBy = (def: ThemeDefinition) =>
      Object.fromEntries(scaleTable(def, lookupOf(def), 'space').columns.map((c) => [c.label, c.values]));

    it('still gives a column per density where the steps differ, and no cell for a step the scale lacks there', () => {
      const def = {
        name: 'dense',
        axes: { density: { default: 'comfortable', values: { comfortable: {}, compact: {} } } },
        scales: { space: { steps: { by: 'density', comfortable: ['sm', 'lg'], compact: ['sm'] }, base: 4, step: 4 } },
        pins: { 'space-sm': { value: '4px', type: 'dimension' }, 'space-lg': { value: '24px', type: 'dimension' } },
      } as unknown as ThemeDefinition;
      expect(scaleTable(def, lookupOf(def), 'space').steps).toEqual(['sm', 'lg']);
      expect(valuesBy(def)).toEqual({ 'density=comfortable': { sm: '4px', lg: '24px' }, 'density=compact': { sm: '4px' } });
    });

    it('gives a column per mode when each mode has different steps', () => {
      const def = {
        name: 'moded',
        axes: { mode: { default: 'dark', values: { dark: {}, light: {} } } },
        scales: { space: { steps: { by: 'mode', light: ['sm'], dark: ['lg'] }, base: 4, step: 4 } },
        pins: { 'space-sm': { value: '4px', type: 'dimension' }, 'space-lg': { value: '8px', type: 'dimension' } },
      } as unknown as ThemeDefinition;
      expect(scaleTable(def, lookupOf(def), 'space').steps).toEqual(['lg', 'sm']);
      expect(valuesBy(def)).toEqual({ 'mode=dark': { lg: '8px' }, 'mode=light': { sm: '4px' } });
    });
  });

  describe('where two scales make one token', () => {
    const pins = { 'space-grid-sm': { value: '1px', type: 'dimension' }, 'type-body-sm': { value: '1px', type: 'dimension' } } as const;

    it('lists the step only in the scale that made it, pinned or not', () => {
      const both: ThemeDefinition = { name: 'both', scales: { space: { steps: ['grid-sm', 'x'], base: 4, step: 4 }, 'space-grid': { steps: ['sm', 'y'], base: 9, step: 9 } } };
      for (const def of [both, { ...both, pins }]) {
        const lookup = lookupOf(def);
        expect(scaleTable(def, lookup, 'space').steps).toEqual(['grid-sm', 'x']);
        const other = scaleTable(def, lookup, 'space-grid');
        expect(other.steps).toEqual(['y']);
        expect(other.columns.every((c) => !Object.hasOwn(c.values, 'sm'))).toBe(true);
      }
    });

    it("leaves out of an inherited scale the step a child's scale replaced, pinned or not", () => {
      const parent: ThemeDefinition = { name: 'p', scales: { type: { steps: ['body-sm', 'body-lg'], base: 12, step: 2 } } };
      const child: ThemeDefinition = { name: 'k', extends: 'p', scales: { 'type-body': { steps: ['sm'], base: 30, step: 1 } } };
      for (const def of [child, { ...child, pins }]) {
        const lookup = lookupOf(parent, def);
        const inherited = scaleTable(def, lookup, 'type');
        expect(inherited.steps).toEqual(['body-lg']);
        expect(inherited.columns.every((c) => !Object.hasOwn(c.values, 'body-sm'))).toBe(true);
        expect(scaleTable(def, lookup, 'type-body').steps).toEqual(['sm']);
      }
    });
  });
});
