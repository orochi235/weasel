import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DEMOS } from '../registry';

/** Every set of props the highlighter was rendered with, so a commit replaced at once still shows. */
const highlighted = vi.hoisted(() => [] as { code: string; language: string }[]);
vi.mock('../SourceView', () => ({
  default: (props: { code: string; language: string }) => {
    highlighted.push(props);
    return <pre>{props.code}</pre>;
  },
}));
import { WeaselDemos } from '../WeaselDemos';
import { renderWithIcons } from '../testIcons';

// Reports every observed element as on screen at once, so the source panel
// fetches its text on mount.
beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private cb: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() { this.cb([{ isIntersecting: true }]); }
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the source panel', () => {
  it('says so when a file fails to load, and stops showing the placeholder', async () => {
    const demo = DEMOS[0];
    vi.spyOn(demo.sources[0], 'load').mockRejectedValue(new Error('chunk is gone'));
    window.history.replaceState(null, '', `/#${demo.id}`);
    const { container } = renderWithIcons(<WeaselDemos />);
    expect((await screen.findByRole('status')).textContent).toMatch(/could not be loaded/);
    expect(container.querySelector('.ckd-source-loading')).toBeNull();
  });

  it("never shows one tab's text in the next tab while that one loads", async () => {
    const demo = DEMOS.find((d) => d.sources.length > 1)!;
    vi.spyOn(demo.sources[0], 'load').mockResolvedValue('FIRST_TAB_TEXT');
    vi.spyOn(demo.sources[1], 'load').mockReturnValue(new Promise(() => {}));
    window.history.replaceState(null, '', `/#${demo.id}`);
    const { container } = renderWithIcons(<WeaselDemos />);
    await screen.findByText(/FIRST_TAB_TEXT/);
    highlighted.length = 0;
    act(() => fireEvent.click(screen.getByRole('tab', { name: demo.sources[1].path.split('/').pop() })));
    expect(highlighted).toEqual([]);
    expect(container.querySelector('.ckd-source-loading')).not.toBeNull();
  });
});
