import { describe, expect, it } from 'vitest';
import { portaledRoots, STORY_MODULES, storyKey, unresolvedKeys } from './a11y.files';
import { JUDGED, KNOWN, UNSWEPT } from './a11y.known';

describe('a11y sweep tables', () => {
  it('names a story file that is gone', () => {
    const files = ['../../packages/ui/src/A.stories.tsx'];
    expect(unresolvedKeys({ KNOWN: { 'ui/src/A.stories.tsx': {}, 'ui/src/B.stories.tsx': {} } }, files)).toEqual([
      'KNOWN: ui/src/B.stories.tsx',
    ]);
  });

  it('keys every entry by a story file the sweep renders', () => {
    expect(Object.keys(STORY_MODULES).length).toBeGreaterThan(0);
    expect(unresolvedKeys({ KNOWN, JUDGED, UNSWEPT }, Object.keys(STORY_MODULES))).toEqual([]);
  });

  it('keys a file by its path under packages/', () => {
    expect(storyKey('../../packages/labkit/src/x/X.stories.tsx')).toBe('labkit/src/x/X.stories.tsx');
  });
});

describe('portaledRoots', () => {
  it("finds what the story put in the body beside its host, not what was there before, its host's own root, or React Aria's announcer", () => {
    const old = document.body.appendChild(document.createElement('div'));
    const before = new Set(document.body.children);
    const stage = document.body.appendChild(document.createElement('div'));
    const host = stage.appendChild(document.createElement('div'));
    const dialog = document.body.appendChild(document.createElement('div'));
    const announcer = document.body.appendChild(document.createElement('div'));
    announcer.setAttribute('data-live-announcer', 'true');
    try {
      expect(portaledRoots(before, host)).toEqual([dialog]);
    } finally {
      for (const el of [old, stage, dialog, announcer]) el.remove();
    }
  });
});
