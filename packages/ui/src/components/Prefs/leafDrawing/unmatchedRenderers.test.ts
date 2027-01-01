import type { PrefGroup, PrefObject, PrefSection } from '@weasel-js/prefs';
import { afterEach, expect, it, vi } from 'vitest';
import { warnUnmatchedRenderers } from './unmatchedRenderers';

afterEach(() => vi.restoreAllMocks());

const num = (name: string) => ({ kind: 'number' as const, name, description: '', default: 0 });
const stroke: PrefObject = { kind: 'object', name: 'Stroke', description: '', default: {}, children: { look: { name: 'Look', members: { width: num('Width') } } } };
const more: PrefSection = { name: 'More', members: { gap: num('Gap') } };
const schema: PrefGroup = { name: 'Prefs', children: { stroke } };
const section: PrefSection = { name: 'Prefs', members: { stroke, more } };

it('takes a renderer keyed by the path of a field in a section, since a section key is no segment of it', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  warnUnmatchedRenderers({ 'stroke.width': 1, gap: 1 }, schema, more);
  warnUnmatchedRenderers({ 'stroke.width': 1, gap: 1 }, section);
  expect(warn).not.toHaveBeenCalled();
});

it('warns of a renderer keyed through a section key, which names no leaf', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  warnUnmatchedRenderers({ 'stroke.look.width': 1, 'more.gap': 1 }, schema, more, section);
  expect(warn).toHaveBeenCalledTimes(2);
});

it('takes a renderer keyed by the path of a field in an entry of a list or a map', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const phase: PrefObject = { kind: 'object', name: 'Phase', description: '', default: {}, children: { gain: num('Gain') } };
  const entries: PrefGroup = {
    name: 'Prefs',
    children: {
      phases: { kind: 'list', name: 'Phases', description: '', default: [], item: phase },
      byName: { kind: 'map', name: 'By name', description: '', default: {}, item: phase },
    },
  };
  warnUnmatchedRenderers({ 'phases.0.gain': 1, 'byName.low.gain': 1, 'byName.build.local': 1, 'byName.build.local.gain': 1, 'phases.0': 1 }, entries);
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
