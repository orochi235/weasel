import { act, render, screen } from '@testing-library/react';
import * as React from 'react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';

// Exercises scripts/vitest-act-guard.setup.ts, which every jsdom project loads first. The tests run in order and
// share the file's React: the last one breaks it on purpose.

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

let staleAct: unknown;

describe('the act guard', () => {
  it('is the act() both React and RTL hand out', async () => {
    let ran = false;
    await act(async () => {
      ran = true;
    });
    expect(ran).toBe(true);
    expect(React.act.name).toBe('guardedAct');
  });

  it.fails('stops a timed-out body at its act() instead of letting it reach the next test', { timeout: 100, retry: 0 }, async () => {
    try {
      await act(async () => {
        await sleep(400);
      });
    } catch (error) {
      staleAct = error;
    }
  });

  it('waited for that act() to end, refused its body, and left React rendering', () => {
    expect(String(staleAct)).toMatch(/act\(\) refused: ".*stops a timed-out body.*" timed out and has ended/);
    render(createElement('p', null, 'committed'));
    expect(screen.getByText('committed')).toBeInTheDocument();
  });

  it.fails('fails a test whose async act() calls end out of order', async () => {
    const first = act(async () => {
      await sleep(0);
    });
    const second = act(async () => {
      await sleep(0);
      await sleep(0);
    });
    await Promise.all([first, second]);
  });

  it('then refuses every later act() with the reason', () => {
    expect(() => act(() => {})).toThrow(/act\(\) depth was left above 0 by ".*end out of order"/);
  });
});
