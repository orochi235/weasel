import { afterEach, expect, it, vi } from 'vitest';
import { warnUnmatchedRenderers } from './unmatchedRenderers';

afterEach(() => vi.restoreAllMocks());

const num = (name: string) => ({ kind: 'number' as const, name, description: '', default: 0 });
const schema = {
  name: 'Prefs',
  children: {
    stroke: { kind: 'object' as const, name: 'Stroke', description: '', default: {}, children: { look: { name: 'Look', members: { width: num('Width') } } } },
    more: { name: 'More', members: { gap: num('Gap') } },
  },
};

it('takes a renderer keyed by the path of a field in a section, since a section key is no segment of it', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  warnUnmatchedRenderers({ 'stroke.width': 1, gap: 1 }, schema);
  expect(warn).not.toHaveBeenCalled();
});

it('warns of a renderer keyed through a section key, which names no leaf', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  warnUnmatchedRenderers({ 'stroke.look.width': 1, 'more.gap': 1 }, schema);
  expect(warn).toHaveBeenCalledTimes(2);
});

it('takes a renderer keyed by the path of a field in an entry of a list or a map', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const phase = { kind: 'object' as const, name: 'Phase', description: '', default: {}, children: { gain: num('Gain') } };
  const entries = {
    name: 'Prefs',
    children: {
      phases: { kind: 'list' as const, name: 'Phases', description: '', default: [], item: phase },
      byName: { kind: 'map' as const, name: 'By name', description: '', default: {}, item: phase },
    },
  };
  warnUnmatchedRenderers({ 'phases.0.gain': 1, 'byName.low.gain': 1, 'byName.build.local': 1, 'phases.0': 1 }, entries);
  expect(warn).not.toHaveBeenCalled();
  warnUnmatchedRenderers({ 'phases.gain': 1 }, entries);
  expect(warn).toHaveBeenCalledTimes(1);
});

it('keeps a bounded memory of the keys it warned of, warning again of one it has let go', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const many = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`gone${i}`, 1]));
  warnUnmatchedRenderers(many, schema);
  warnUnmatchedRenderers({ gone0: 1 }, schema);
  expect(warn).toHaveBeenCalledTimes(301);
});
