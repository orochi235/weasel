import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClipDemo } from '../ClipDemo';

const failSave = vi.hoisted(() => ({ on: false }));
vi.mock('@weasel-js/animator', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/animator')>();
  return {
    ...real,
    toClip: (...args: Parameters<typeof real.toClip>) => {
      if (failSave.on) throw new Error('the track "box" holds a function with no name');
      return real.toClip(...args);
    },
  };
});

afterEach(() => { failSave.on = false; cleanup(); });

const code = () => screen.getByLabelText('Clip JSON') as HTMLTextAreaElement;
const click = (name: string) => act(() => { fireEvent.click(screen.getByRole('button', { name })); });

describe('ClipDemo', () => {
  it('refuses a clip whose event its binder does not know', () => {
    render(<ClipDemo />);
    fireEvent.change(code(), { target: { value: code().value.replaceAll('"name": "log"', '"name": "note"') } });
    click('load the JSON');
    expect(screen.getByText(/no event named "note"/)).toBeTruthy();
  });

  it('saves the loaded clip’s loop, ranges and duration', () => {
    render(<ClipDemo />);
    const loaded = { ...JSON.parse(code().value), loop: 2, duration: 3000, ranges: { intro: [0, 900] } };
    fireEvent.change(code(), { target: { value: JSON.stringify(loaded) } });
    click('load the JSON');
    click('save to JSON');
    const saved = JSON.parse(code().value);
    expect(saved.loop).toBe(2);
    expect(saved.duration).toBe(3000);
    expect(saved.ranges).toEqual({ intro: [0, 900] });
  });

  it('clears a failed load’s error when a save succeeds', () => {
    render(<ClipDemo />);
    fireEvent.change(code(), { target: { value: '{ not json' } });
    click('load the JSON');
    expect(document.querySelector('[class*="error"]')!.textContent).not.toBe('');
    click('save to JSON');
    expect(document.querySelector('[class*="error"]')!.textContent).toBe('');
  });

  it('reports a save toClip refuses instead of throwing', () => {
    render(<ClipDemo />);
    failSave.on = true;
    const before = code().value;
    expect(() => click('save to JSON')).not.toThrow();
    expect(screen.getByText(/function with no name/)).toBeTruthy();
    expect(code().value).toBe(before);
  });
});
