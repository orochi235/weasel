import { describe, expect, it } from 'vitest';
import { dockPanel, panelKey, undockedPanelsOf, undockPanel } from './undock';

describe('undocked panel bookkeeping', () => {
  it('keys a panel by its trial and section, so two trials can undock the same section', () => {
    expect(panelKey('t1', 'settings')).not.toBe(panelKey('t2', 'settings'));
  });

  it('keys two different pairs apart even where their ids hold the separator', () => {
    expect(panelKey('review', 'details::metrics')).not.toBe(panelKey('review::details', 'metrics'));
    const both = undockPanel(
      undockPanel({}, 'review', 'details::metrics'),
      'review::details',
      'metrics',
    );
    expect(Object.keys(both)).toHaveLength(2);
    expect(panelKey('t-1', 'settings')).toBe('t-1::settings');
  });

  it('reads stored panels under the key of their own trial and section', () => {
    const panel = { trialId: 'a:b', sectionId: 'c', as: 'tile' as const };
    expect(undockedPanelsOf({ 'a:b::c': panel, junk: 3 })).toEqual({
      [panelKey('a:b', 'c')]: panel,
    });
  });

  it('records an undock as a tile by default', () => {
    const next = undockPanel({}, 't1', 'settings');
    expect(next[panelKey('t1', 'settings')]).toEqual({
      trialId: 't1',
      sectionId: 'settings',
      as: 'tile',
    });
  });

  it('records the requested target', () => {
    const next = undockPanel({}, 't1', 'settings', 'floating');
    expect(next[panelKey('t1', 'settings')]?.as).toBe('floating');
  });

  it('re-undocking to a different target moves it rather than adding a second', () => {
    const once = undockPanel({}, 't1', 'settings', 'tile');
    const twice = undockPanel(once, 't1', 'settings', 'floating');
    expect(Object.keys(twice)).toHaveLength(1);
    expect(twice[panelKey('t1', 'settings')]?.as).toBe('floating');
  });

  it('docking removes it and leaves other panels alone', () => {
    const both = undockPanel(undockPanel({}, 't1', 'a'), 't1', 'b');
    const next = dockPanel(both, 't1', 'a');
    expect(Object.keys(next)).toEqual([panelKey('t1', 'b')]);
  });

  it('closing a trial takes its undocked panels with it', () => {
    const panels = undockPanel(undockPanel({}, 't1', 'a'), 't2', 'a');
    expect(Object.keys(dockPanel(panels, 't1'))).toEqual([panelKey('t2', 'a')]);
  });
});
