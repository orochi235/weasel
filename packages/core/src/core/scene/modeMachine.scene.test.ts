import { describe, expect, it } from 'vitest';
import { DEFAULT_MODES, createModeMachine } from '@weasel-js/modes';
import { createScene } from './scene';

/** A scene whose history notifies its subscribers as a journal opens, before handing the journal back. */
function sceneWithOneShot(listener: () => void) {
  const scene = createScene<unknown, 'default'>({ systemLayers: [{ id: 'default' }] });
  return {
    scene,
    arm() {
      const off = scene.subscribe(() => { off(); listener(); });
    },
  };
}

describe('a mode machine over a scene history, heard as its journal opens', () => {
  it('a subscriber that leaves the mode as attach opens its journal leaves nothing open', () => {
    let m: ReturnType<typeof createModeMachine> | null = null;
    const { scene, arm } = sceneWithOneShot(() => m!.leaveMode());
    m = createModeMachine({ modes: DEFAULT_MODES, history: scene.history, initial: 'crop', detached: true });
    arm();
    m.attach();
    expect(m.registry.current().id).toBe('normal');
    expect(m.getActiveJournal()).toBeNull();
    expect(scene.history.activeJournal?.()).toBeNull();
    expect(scene.history.openJournals()).toEqual([]);
  });

  it('a subscriber that detaches as attach opens the journal lands it and keeps the mode', () => {
    let m: ReturnType<typeof createModeMachine> | null = null;
    const { scene, arm } = sceneWithOneShot(() => m!.detach());
    m = createModeMachine({ modes: DEFAULT_MODES, history: scene.history, initial: 'crop', detached: true });
    arm();
    m.attach();
    expect(m.registry.current().id).toBe('crop');
    expect(m.getActiveJournal()).toBeNull();
    expect(scene.history.openJournals()).toEqual([]);
    m.attach();
    expect(m.getActiveJournal()).toBe(scene.history.activeJournal?.());
  });

  it('a subscriber that enters another mode as enterMode opens the journal is refused', () => {
    let m: ReturnType<typeof createModeMachine> | null = null;
    let refusal: unknown = null;
    const { scene, arm } = sceneWithOneShot(() => {
      try { m!.enterMode('text-edit', { targetId: 't' }); } catch (err) { refusal = err; }
    });
    m = createModeMachine({ modes: DEFAULT_MODES, history: scene.history });
    arm();
    m.enterMode('path-edit', { targetId: 'p' });
    expect(String(refusal)).toMatch(/while mode "path-edit" is active/);
    expect(m.registry.current().id).toBe('path-edit');
    expect(m.getActiveJournal()).toBe(scene.history.activeJournal?.());
    expect(scene.history.openJournals()).toHaveLength(1);
    m.exitMode();
    expect(scene.history.openJournals()).toEqual([]);
  });

  it('a subscriber that cancels a strict mode as it opens takes the journal back', () => {
    let m: ReturnType<typeof createModeMachine> | null = null;
    const { scene, arm } = sceneWithOneShot(() => m!.cancelMode());
    m = createModeMachine({ modes: DEFAULT_MODES, history: scene.history });
    arm();
    m.enterMode('crop', {});
    expect(m.registry.current().id).toBe('normal');
    expect(m.getActiveJournal()).toBeNull();
    expect(scene.history.openJournals()).toEqual([]);
    expect(scene.history.canUndo()).toBe(false);
  });
});
