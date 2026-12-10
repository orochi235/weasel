import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { installLeakProbe } from '@weasel-js/react/testing/leakProbe';
import { cycle } from './teardown';

function Broken(): never {
  throw new Error('broken story');
}

describe('cycle', () => {
  it('takes its container out of the document when the story throws', async () => {
    const probe = installLeakProbe();
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const before = document.body.children.length;
    try {
      await expect(cycle(probe, Broken)).rejects.toThrow('broken story');
    } finally {
      quiet.mockRestore();
      probe.restore();
    }
    expect(document.body.children.length).toBe(before);
  });

  it('pokes a story root that is itself focusable once, leaving room for the controls inside it', async () => {
    const pressed: string[] = [];
    function Story() {
      return (
        <div tabIndex={0}>
          {['a', 'b', 'c'].map((n) => (
            <button key={n} type="button" onClick={() => pressed.push(n)}>{n}</button>
          ))}
        </div>
      );
    }
    const probe = installLeakProbe();
    try {
      await cycle(probe, Story);
    } finally {
      probe.restore();
    }
    expect(pressed).toEqual(['a', 'b', 'c']);
  });

  it('pokes the controls a story portals to the body', async () => {
    const pressed: string[] = [];
    function Story() {
      return createPortal(
        <div role="dialog" aria-label="Open">
          <button type="button" onClick={() => pressed.push('close')}>Close</button>
        </div>,
        document.body,
      );
    }
    const probe = installLeakProbe();
    try {
      await cycle(probe, Story);
    } finally {
      probe.restore();
    }
    expect(pressed).toEqual(['close']);
  });

  it('hands back a timeout the unmount left pending, though its flush runs it', async () => {
    function Story() {
      useEffect(() => {
        setTimeout(() => {}, 60_000);
      }, []);
      return null;
    }
    const probe = installLeakProbe();
    try {
      const left = await cycle(probe, Story);
      expect(left.filter((r) => r.kind === 'timeout')).toHaveLength(1);
      expect(probe.live().filter((r) => r.kind === 'timeout')).toHaveLength(0);
    } finally {
      probe.restore();
    }
  });
});
