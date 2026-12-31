import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { CanvasSize, DrawCanvasProps } from '@weasel-js/core';
import type { TextDrawCommand } from '@weasel-js/renderer';

let canvas: DrawCanvasProps | null = null;
vi.mock('@weasel-js/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/core')>()),
  DrawCanvas: (props: DrawCanvasProps) => { canvas = props; return <canvas />; },
}));

const { TextDomDemo } = await import('../TextDomDemo');

const overlay = () => document.querySelector<HTMLElement>('[contenteditable]');

describe('TextDomDemo', () => {
  it('opens an editable overlay seeded with the styled runs', () => {
    render(<TextDomDemo />);
    expect(overlay()).toBeNull();
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Edit' })); });
    const el = overlay();
    expect(el?.textContent).toBe('Edit this line in place');
    expect(el?.querySelectorAll('[data-run]').length).toBe(3);
  });

  it('writes the edited text back as runs on Enter', () => {
    render(<TextDomDemo />);
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Edit' })); });
    const el = overlay()!;
    el.querySelectorAll('[data-run]')[2]!.textContent = ' line, edited';
    act(() => { fireEvent.keyDown(el, { key: 'Enter' }); });
    expect(overlay()).toBeNull();
    const runs = within(screen.getByRole('list', { name: 'runs' })).getAllByRole('listitem');
    expect(runs.map((r) => r.querySelector('code')?.textContent)).toEqual(['"Edit "', '"this"', '" line, edited"']);
    expect(runs[1]!.textContent).toContain('bold');
  });

  it('wraps the committed text at the editor box\'s width, at the opening size and after a resize', () => {
    render(<TextDomDemo />);
    const wrapWidth = () => (canvas!.draw as TextDrawCommand[])[0]!.maxWidth;
    const editorWidth = () => {
      act(() => { fireEvent.click(screen.getByRole('button', { name: 'Edit' })); });
      const width = overlay()!.style.width;
      act(() => { fireEvent.keyDown(overlay()!, { key: 'Escape' }); });
      return width;
    };
    for (const size of [{ width: 520, height: 140 }, { width: 200, height: 220 }] satisfies CanvasSize[]) {
      act(() => { canvas!.onResize!(size); });
      expect(wrapWidth()).toBe(size.width - 48);
      expect(editorWidth()).toBe(`${size.width - 48}px`);
    }
  });
});
