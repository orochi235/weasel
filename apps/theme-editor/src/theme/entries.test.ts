import type { ThemeDefinition } from '@weasel-js/theme';
import { derive, mergeChain } from '@weasel-js/theme/engine';
import { describe, expect, it } from 'vitest';
import { layerEntries } from './entries';
import { child, lookupOf, weasel } from './fixtures';
import { countTokens } from './model';

const lookup = lookupOf(child);
const derived = (def: ThemeDefinition, mode = 'dark') => derive(def, { mode }, lookup);

describe('layerEntries', () => {
  it('groups a token as the emitted manifest does, the status families merged', () => {
    const entries = layerEntries('pins', weasel, derived(weasel), { mode: 'dark' }, weasel);
    expect(entries.find((e) => e.name === 'gray-800')).toMatchObject({ group: 'gray', type: 'color' });
    expect(entries.find((e) => e.name === 'radius-md')).toMatchObject({ group: 'radius' });
    const status = entries.filter((e) => /^(danger|warning|success|info)-/.test(e.name));
    expect(status.length).toBeGreaterThan(0);
    expect(status.every((e) => e.group === 'status')).toBe(true);
  });

  it('marks every pin overridden, because a pin is itself the override Reset drops', () => {
    expect(layerEntries('pins', weasel, derived(weasel), { mode: 'dark', density: 'comfortable' }, weasel).every((e) => e.overridden)).toBe(true);
  });

  it('offers a pinned alpha as the value alone, so editing cannot write the percentage back', () => {
    const entries = layerEntries('pins', weasel, derived(weasel), { mode: 'dark' }, weasel);
    expect(entries.find((e) => e.name === 'line-subtle')).toMatchObject({ value: '{fg}' });
  });

  it('lists the components a child inherits, so inspect has a row to jump to', () => {
    const inherited = Object.keys(weasel.components ?? {});
    expect(inherited.length).toBeGreaterThan(0);
    const names = layerEntries('components', child, derived(child), { mode: 'dark' }, mergeChain(child, lookup)).map((e) => e.name);
    expect(names).toEqual(expect.arrayContaining(inherited));
  });

  it('types a seed from its value, so a hex seed edits as a color and a number as a number', () => {
    const seeded = { ...weasel, seeds: { brand: '#0b6e8a', unit: 4 } } as ThemeDefinition;
    expect(layerEntries('seeds', seeded, derived(seeded), { mode: 'dark' }, seeded)).toEqual([
      { name: 'seeds.brand', type: 'color', group: 'seeds', value: '#0b6e8a' },
      { name: 'seeds.unit', type: 'number', group: 'seeds', value: '4' },
    ]);
  });

  it('serializes an array value the way the emitter does, not as JSON', () => {
    const entries = layerEntries('pins', weasel, derived(weasel), { mode: 'dark' }, weasel);
    expect(entries.find((e) => e.name === 'ease-out-cubic')?.value).toBe('cubic-bezier(0.33, 1, 0.68, 1)');
    expect(entries.find((e) => e.name === 'font-ui')?.value).toBe(
      "Oswald, 'Helvetica Neue Condensed', 'Arial Narrow', system-ui, sans-serif",
    );
  });

  it('lists a pin only where it applies, as the rail counts it', () => {
    const def = { ...weasel, pins: { ...weasel.pins, gap: { by: 'mode', dark: { value: '4px', type: 'dimension' } } } } as ThemeDefinition;
    for (const mode of ['dark', 'light']) {
      const result = derived(def, mode);
      expect(layerEntries('pins', def, result, { mode }, def)).toHaveLength(countTokens(def, result, def, { mode }).layers.pins.count);
    }
  });

  it("lists a component layer's own tokens", () => {
    const def = { ...weasel, components: { 'demo-gap': { value: '3px', type: 'dimension' } } } as ThemeDefinition;
    expect(layerEntries('components', def, derived(def), { mode: 'dark' }, def).find((e) => e.name === 'demo-gap')).toMatchObject({
      type: 'dimension',
      value: '3px',
      group: 'demo',
    });
  });

  it('leaves a component token unmarked when nothing pins it', () => {
    const fresh = 'demo-gap';
    // Vacuous if weasel ever pins this name itself, which is what makes tb-height below overridden.
    expect(Object.hasOwn(weasel.pins ?? {}, fresh)).toBe(false);
    const def = { ...weasel, components: { [fresh]: { value: '3px', type: 'dimension' } } } as ThemeDefinition;
    expect(layerEntries('components', def, derived(def), { mode: 'dark' }, def).find((e) => e.name === fresh)?.overridden).toBe(false);
  });

  it('marks a component token overridden where a pin replaced it', () => {
    expect(Object.hasOwn(weasel.pins ?? {}, 'tb-height')).toBe(true);
    const def = { ...weasel, components: { 'tb-height': { value: '28px', type: 'dimension' } } } as ThemeDefinition;
    // tb-height's pin varies by density, so the selection names one, as the workbench's always does.
    const full = { mode: 'dark', density: 'comfortable' };
    expect(layerEntries('components', def, derive(def, full, lookup), full, def).find((e) => e.name === 'tb-height')?.overridden).toBe(true);
  });
});
