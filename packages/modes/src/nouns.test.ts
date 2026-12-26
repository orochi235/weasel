import { describe, expect, it } from 'vitest';
import { capabilityNounOf, capabilityNounRegistry, registerCapabilityNoun, type CapabilityNoun } from './nouns';

describe('capability nouns', () => {
  it('hold a copy of what was registered, so changing the object passed in changes no reader', () => {
    const noun: { name: string; label: string } = { name: 'test:copied', label: 'Copied' };
    const off = registerCapabilityNoun(noun);
    try {
      const version = capabilityNounRegistry.getVersion();
      noun.label = 'Changed';
      noun.name = 'test:renamed';
      expect(capabilityNounOf('test:copied.edit')).toEqual({ name: 'test:copied', label: 'Copied' });
      expect(capabilityNounRegistry.get('test:renamed')).toBeUndefined();
      expect(capabilityNounRegistry.getVersion()).toBe(version);
    } finally {
      off();
    }
  });

  it('hand out nouns that refuse a change in place, a shipped one included', () => {
    const off = registerCapabilityNoun({ name: 'test:frozen', label: 'Frozen' });
    try {
      for (const tag of ['test:frozen.edit', 'path.edit'] as const) {
        const noun = capabilityNounOf(tag) as { label: string };
        expect(() => { noun.label = 'x'; }).toThrow(TypeError);
      }
    } finally {
      off();
    }
  });

  it('change by registering a changed copy, which subscribers hear', () => {
    const off = registerCapabilityNoun({ name: 'test:relabel', label: 'Before' });
    let heard = 0;
    const unsubscribe = capabilityNounRegistry.subscribe(() => { heard++; });
    const noun: CapabilityNoun = capabilityNounOf('test:relabel.edit')!;
    const offAgain = registerCapabilityNoun({ ...noun, label: 'After' });
    try {
      expect(heard).toBeGreaterThan(0);
      expect(capabilityNounOf('test:relabel.edit')?.label).toBe('After');
    } finally {
      offAgain();
      off();
      unsubscribe();
    }
  });
});
