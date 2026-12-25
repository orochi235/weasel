/** Each ResolutionView story opens on the input its blurb describes. */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ResolutionView } from './ResolutionView';
import meta, { Default, HotkeyHeld, PenActive } from './ResolutionView.stories';

afterEach(cleanup);

function renderStory(story: { args?: object }): void {
  render(<ResolutionView {...(meta.args as Parameters<typeof ResolutionView>[0])} {...story.args} />);
}

const verdictOf = (action: string): string => screen.getByRole('row', { name: new RegExp(action.replace('.', '\\.')) }).textContent ?? '';

describe('ResolutionView stories', () => {
  it('Default: the active tool’s move fires, and the ambient pan sits below it', () => {
    renderStory(Default);
    expect(verdictOf('move')).toContain('fires');
    expect(verdictOf('viewport.dragPan')).toContain('shadowed');
  });

  it('PenActive: a drag on the pen’s anchor reaches its predicate binding', () => {
    renderStory(PenActive);
    expect(verdictOf('pen.adjust')).toContain('fires');
  });

  it('HotkeyHeld: the held hand’s drag fires over select’s move', () => {
    renderStory(HotkeyHeld);
    expect(verdictOf('hand.pan')).toContain('fires');
    expect(verdictOf('move')).toContain('shadowed');
  });
});
