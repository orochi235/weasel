import { describe, expect, it } from 'vitest';
import { keyLegendsFromFormatted } from './keyLegendsFromFormatted';

const labels = (legend: string) => keyLegendsFromFormatted(legend).map((k) => k.label);

describe('keyLegendsFromFormatted', () => {
  it('sets each modifier glyph apart from the key after it', () => {
    expect(labels('⌘Z')).toEqual(['⌘', 'Z']);
    expect(labels('⇧⌘Z')).toEqual(['⇧', '⌘', 'Z']);
    expect(labels('⌘,')).toEqual(['⌘', ',']);
  });

  it('keeps a named key whole, and a modifier pressed alone as the key', () => {
    expect(labels('Space')).toEqual(['Space']);
    expect(labels('⌘Enter')).toEqual(['⌘', 'Enter']);
    expect(labels('⇧')).toEqual(['⇧']);
  });

  it('splits modifiers spelled out and joined by a plus, and reads a lone plus as a key', () => {
    expect(labels('Ctrl+Shift+Z')).toEqual(['Ctrl', 'Shift', 'Z']);
    expect(labels('+')).toEqual(['+']);
    expect(labels('⌘+')).toEqual(['⌘', '+']);
    expect(labels('Ctrl++')).toEqual(['Ctrl', '+']);
    expect(labels('Ctrl+Shift++')).toEqual(['Ctrl', 'Shift', '+']);
  });

  it('reads a plus after a joining plus as the key', () => {
    expect(labels('Ctrl++')).toEqual(['Ctrl', '+']);
    expect(labels('Ctrl+Shift++')).toEqual(['Ctrl', 'Shift', '+']);
  });

  it('keeps a plus with a combining mark whole, as the key', () => {
    expect(labels('Ctrl++\u0301')).toEqual(['Ctrl', '+\u0301']);
    expect(labels('⌘+\u0301')).toEqual(['⌘', '+\u0301']);
    expect(labels('+\u0301')).toEqual(['+\u0301']);
  });
});
