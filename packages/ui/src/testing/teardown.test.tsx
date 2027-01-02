import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { installLeakProbe } from '@weasel-js/react/testing/leakProbe';
import { cycle } from './teardown';

function Broken(): never {
  throw new Error('broken story');
}

const pressed: string[] = [];

function MenuBar() {
  return (
    <div role="menubar" aria-label="Edit" tabIndex={0}>
      {['a', 'b', 'c'].map((n) => (
        <button key={n} type="button" role="menuitem" onClick={() => pressed.push(n)}>{n}</button>
      ))}
    </div>
  );
}

function PortaledDialog() {
  return createPortal(
    <div role="dialog" aria-label="Open">
      <button type="button" onClick={() => pressed.push('close')}>Close</button>
    </div>,
    document.body,
  );
}

async function cycleOnce(Story: () => ReactNode): Promise<void> {
  pressed.length = 0;
  const probe = installLeakProbe();
  try {
    await cycle(probe, Story);
  } finally {
    probe.restore();
  }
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
    await cycleOnce(MenuBar);
    expect(pressed).toEqual(['a', 'b', 'c']);
  });

  it('pokes the controls a story portals to the body', async () => {
    await cycleOnce(PortaledDialog);
    expect(pressed).toEqual(['close']);
  });
});

it('pokes sibling story roots', async () => {
  await cycleOnce(() => (
    <>
      <h2>Settings</h2>
      <button type="button" onClick={() => pressed.push('apply')}>Apply</button>
    </>
  ));
  expect(pressed).toEqual(['apply']);
});

it('removes the teardown host when a story cleanup throws', async () => {
  function BrokenCleanup() {
    useEffect(() => () => { throw new Error('cleanup failed'); }, []);
    return <div />;
  }
  const before = [...document.body.children];
  await expect(cycleOnce(BrokenCleanup)).rejects.toThrow('cleanup failed');
  expect([...document.body.children]).toEqual(before);
});
