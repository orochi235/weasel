import { describe, it, expect } from 'vitest';
import { parseRoute } from './routeGrammar';
import { describeRoute, ROUTE_FIELD_DEFINITIONS } from './describeRoute';
import { routeToSpec } from './routeToSpec';
import { matchSpec } from '../ui/match';

describe('describeRoute — keyHeld', () => {
  it('phrases keyHeld as "holds {key}"', () => {
    expect(describeRoute(parseRoute('[initial] keyHeld(Space)'))).toBe(
      'Fires when the user holds Space, while the tool is idle.',
    );
  });

  it('names the space bar whichever way the route spells it', () => {
    expect(describeRoute(parseRoute('[initial] keyHeld( )'))).toBe(
      'Fires when the user holds Space, while the tool is idle.',
    );
  });

  it('names a literal asterisk key whichever case the route spells it in', () => {
    expect(describeRoute(parseRoute('[initial] keyHeld(asterisk)'))).toBe(
      'Fires when the user holds Asterisk, while the tool is idle.',
    );
  });

  it('combines modifiers into the keyHeld phrase', () => {
    expect(describeRoute(parseRoute('[initial] keyHeld(Space) +mod'))).toBe(
      'Fires when the user holds Mod and holds Space, while the tool is idle.',
    );
  });
});

describe('describeRoute wildcard args', () => {
  it('says "any" rather than printing the wildcard sentinel', () => {
    expect(describeRoute(parseRoute('[*:*] drop'))).toContain('drops any content');
    expect(describeRoute(parseRoute('[*:*] paste'))).toContain('pastes any content');
    expect(describeRoute(parseRoute('[*:*] drop(image/*|text/plain)'))).toContain('drops image/* or text/plain content');
    expect(describeRoute(parseRoute(String.raw`[*:*] carry(Shapes (2D\) + 3D|a\|b)`))).toContain('carries Shapes (2D) + 3D or a|b onto');
    // The matcher reads each glob's essence, so parameters do not narrow it, and a glob another covers adds nothing.
    // A carry is taken as it comes over, or over a target as it moves there, and on release if nothing took it sooner.
    expect(describeRoute(parseRoute('[*:*] carry(image/*) => kind:rect'))).toBe(
      'Fires when the user carries image/* onto or over a rect, or releases it there if nothing took it sooner.',
    );
    expect(describeRoute(parseRoute('[*:*] carry(image/*)'))).toBe(
      'Fires when the user carries image/* onto the canvas, or releases it there if nothing took it sooner.',
    );
    expect(describeRoute(parseRoute('[*:*] paste(text/plain;charset=utf-8)'))).toContain('pastes text/plain content');
    expect(describeRoute(parseRoute('[*:*] drop(image/png|Image/*|text/plain; a=1|TEXT/PLAIN)'))).toContain('drops Image/* or text/plain content');
    expect(describeRoute(parseRoute('[*:*] drop(image/png|*/*)'))).toContain('drops any content');
    expect(describeRoute(parseRoute('[initial] multiTouchTap'))).toContain('taps with multiple fingers');
    expect(describeRoute(parseRoute('[initial] keyDown'))).toContain('presses any key');
  });
  it('still names a concrete arg', () => {
    expect(describeRoute(parseRoute('[initial] keyDown(Delete)'))).toContain('presses Delete');
    expect(describeRoute(parseRoute('[initial] multiTouchTap(3)'))).toContain('taps with 3 fingers');
  });
  it('never emits the wildcard sentinel in prose', () => {
    for (const r of ['[*:*] drop', '[*:*] paste', '[initial] multiTouchTap', '[initial] keyDown', '[engaged] wheel']) {
      expect(describeRoute(parseRoute(r))).not.toContain('*');
    }
  });
});

describe('describeRoute — pinch', () => {
  it('phrases pinch by direction', () => {
    expect(describeRoute(parseRoute('[initial] pinch'))).toContain('the user pinches');
    expect(describeRoute(parseRoute('[initial] pinch(out)'))).toContain('the user pinches out');
    expect(describeRoute(parseRoute('[initial] pinch(in)'))).toContain('the user pinches in');
  });
});

describe('describeRoute — modifiers', () => {
  const action = (route: string) =>
    describeRoute(parseRoute(route), { capitalize: false, period: false })
      .replace(/^fires when /, '')
      .replace(/, while .*$/, '');

  it('reads a pointer gesture with no, one, two and three modifiers', () => {
    expect(action('[initial] drag')).toBe('the user drags anywhere with the primary button');
    expect(action('[initial] drag +alt')).toBe('the user Alt-drags anywhere with the primary button');
    expect(action('[initial] drag(middle)')).toBe('the user drags anywhere with the middle button');
    expect(action('[initial] drag(secondary)')).toBe('the user drags anywhere with the secondary button');
    expect(action('[initial] drag(*)')).toBe('the user drags anywhere with any button');
    expect(action('[initial] drag +mod +alt')).toBe('the user holds Mod and Alt and drags anywhere with the primary button');
    expect(action('[initial] drag +mod +shift +alt')).toBe(
      'the user holds Mod, Shift, and Alt and drags anywhere with the primary button',
    );
  });

  it('reads the same way for every targeted gesture', () => {
    expect(action('[initial] click => empty +shift')).toBe('the user Shift-clicks on empty canvas');
    expect(action('[initial] click => empty +mod +shift')).toBe(
      'the user holds Mod and Shift and clicks on empty canvas',
    );
    expect(action('[initial] doubleClick +mod +alt')).toBe('the user holds Mod and Alt and double-clicks anywhere');
    expect(action('[initial] pointerDown +shift +alt')).toBe('the user holds Shift and Alt and presses anywhere');
    expect(action('[initial] contextMenu +ctrl +meta')).toBe(
      'the user holds Ctrl and Meta and opens a context menu anywhere by right-clicking, pressing the ContextMenu key, or long-pressing where nothing else takes it',
    );
    expect(action('[initial] contextMenu => empty')).toBe(
      'the user opens a context menu on empty canvas by right-clicking, pressing the ContextMenu key, or long-pressing where nothing else takes it',
    );
    // The modifiers and the target bind every source, the key and the long-press too.
    expect(action('[*:*] contextMenu => selected-body +shift')).toBe(
      'the user holds Shift and opens a context menu on a selected node by right-clicking, pressing the ContextMenu key, or long-pressing where nothing else takes it',
    );
    expect(action('[initial] longPress')).toBe('the user long-presses anywhere');
    expect(action('[initial] longPress +shift +alt')).toBe('the user holds Shift and Alt and long-presses anywhere');
    expect(action('[initial] wheel(up) +mod +shift')).toBe('the user holds Mod and Shift and scrolls up anywhere');
    expect(action('[initial] pinch(in) +alt')).toBe('the user Alt-pinches in anywhere');
  });

  it('reads keys with a "holds … and" lead at any count', () => {
    expect(action('[initial] keyDown(z)')).toBe('the user presses z');
    expect(action('[initial] keyDown(z) +mod')).toBe('the user holds Mod and presses z');
    expect(action('[initial] keyDown(z) +mod +shift')).toBe('the user holds Mod and Shift and presses z');
    expect(action('[initial] keyUp(z) +mod +shift +alt')).toBe('the user holds Mod, Shift, and Alt and releases z');
  });

  it('names modifiers on targetless gestures instead of dropping them', () => {
    expect(action('[initial] multiTouchTap(3) +shift')).toBe('the user Shift-taps with 3 fingers');
    expect(action('[*:*] drop +alt')).toBe('the user Alt-drops any content onto the canvas');
    expect(action('[*:*] drop +shift +alt')).toBe('the user holds Shift and Alt and drops any content onto the canvas');
  });

  it('reads a key route\'s optional modifiers as optional, not as part of the key', () => {
    expect(describeRoute(parseRoute('[initial] keyDown(z?shift) +mod'))).toBe(
      'Fires when the user holds Mod and presses z, while the tool is idle (Shift optional).',
    );
    expect(describeRoute(parseRoute('[initial] keyDown(ArrowUp?shift?alt) ?mod'))).toContain('(Mod, Shift, and Alt optional)');
  });

  it('keeps optional modifiers in their own clause', () => {
    expect(describeRoute(parseRoute('[initial] drag +mod ?shift'))).toBe(
      'Fires when the user Mod-drags anywhere with the primary button, while the tool is idle (Shift optional).',
    );
  });
});

describe('describeRoute — hover', () => {
  it('tells a move from the pointer leaving, and names what it leaves', () => {
    expect(describeRoute(parseRoute('[initial] hover'))).toContain('moves the pointer');
    expect(describeRoute(parseRoute('[initial] hover'))).not.toContain(' off ');
    expect(describeRoute(parseRoute('[initial] hover(leave)'))).toContain('moves the pointer off the surface');
    expect(describeRoute(parseRoute('[initial] hover(leave) => unselected-body'))).toContain('moves the pointer off an unselected node');
  });

  it('says whether a button may or must be held', () => {
    expect(describeRoute(parseRoute('[initial] hover ?held'))).toContain('moves the pointer anywhere whether or not a button is held, while');
    expect(describeRoute(parseRoute('[initial] hover +held'))).toContain('moves the pointer anywhere with a button held, while');
  });

  it('reads every cell of motion, held, and target as the matcher does', () => {
    const d = (r: string): string => describeRoute(parseRoute(`[*:*] ${r}`));
    // Move: the button rule always binds.
    expect(d('hover')).toBe('Fires when the user moves the pointer anywhere with no button held.');
    expect(d('hover ?held')).toBe('Fires when the user moves the pointer anywhere whether or not a button is held.');
    expect(d('hover +held')).toBe('Fires when the user moves the pointer anywhere with a button held.');
    expect(d('hover => selected-body')).toBe('Fires when the user moves the pointer on a selected node with no button held.');
    expect(d('hover => kind:rect ?held')).toBe('Fires when the user moves the pointer on a rect whether or not a button is held.');
    expect(d('hover => kind:rect +held')).toBe('Fires when the user moves the pointer on a rect with a button held.');
    // Leave off a target: the rule binds only within the view, since an `off` event, a crossing included, skips it.
    expect(d('hover(leave) => kind:rect')).toBe('Fires when the user moves the pointer off a rect, with no button held unless it leaves the view.');
    expect(d('hover(leave) => kind:rect ?held')).toBe('Fires when the user moves the pointer off a rect whether or not a button is held.');
    expect(d('hover(leave) => kind:rect +held')).toBe('Fires when the user moves the pointer off a rect, with a button held unless it leaves the view.');
    // Leave with no target: only the surface's own exit, so no button clause.
    expect(d('hover(leave)')).toBe('Fires when the user moves the pointer off the surface.');
    expect(d('hover(leave) ?held')).toBe('Fires when the user moves the pointer off the surface.');
    expect(d('hover(leave) +held')).toBe('Fires when the user moves the pointer off the surface.');
    // The wildcard names both motions, unlike the bare hover, whose omitted arg is a move.
    expect(d('hover(*)')).toBe('Fires when the user moves the pointer anywhere with no button held, or off the surface.');
    expect(d('hover(*) +held')).toBe('Fires when the user moves the pointer anywhere with a button held, or off the surface.');
    // A move within the target is the wildcard's move arm, so the text names moving on it, not only onto it.
    expect(d('hover(*) => kind:rect')).toBe(
      'Fires when the user moves the pointer on a rect with no button held, or off it, with no button held unless it leaves the view.',
    );
    expect(d('hover(*) => kind:rect +held')).toBe(
      'Fires when the user moves the pointer on a rect with a button held, or off it, with a button held unless it leaves the view.',
    );
    expect(d('hover(*) => kind:rect ?held')).toBe('Fires when the user moves the pointer on or off a rect whether or not a button is held.');
    expect(d('hover(*)')).not.toBe(d('hover'));
  });
});

describe('describeRoute — target forms', () => {
  it('reads each target form as a noun phrase, not as grammar source', () => {
    const on = (target: string) => describeRoute(parseRoute(`[initial] click => ${target}`));
    expect(on('selected-body')).toContain('clicks on a selected node,');
    expect(on('unselected-body')).toContain('clicks on an unselected node,');
    expect(on('kind:rect')).toContain('clicks on a rect,');
    expect(on('kind:ellipse:selected')).toContain('clicks on a selected ellipse,');
    expect(on('affordance:handle:nw')).toContain('clicks on the handle:nw affordance,');
    expect(describeRoute(parseRoute('[initial] hover(leave) => kind:image'))).toContain('off an image');
  });
});

describe('describeRoute — phases', () => {
  it('reads the any-tool idle phase as no tool mid-gesture, as the matcher does', () => {
    expect(describeRoute(parseRoute('[*:initial] keyDown(Delete)'))).toBe(
      'Fires when the user presses Delete, while no tool is mid-gesture.',
    );
    expect(describeRoute(parseRoute('[*:engaged] keyDown(Delete)'))).toBe(
      'Fires when the user presses Delete, while any tool is mid-gesture.',
    );
  });

  it('names no phase for a route that fires whatever the tools are doing', () => {
    expect(describeRoute(parseRoute('[*:*] keyDown(Escape)'))).toBe('Fires when the user presses Escape.');
    expect(describeRoute(parseRoute('[initial,rect:*] click'))).toBe('Fires when the user clicks anywhere.');
    expect(describeRoute(parseRoute('[*:*] keyDown(z?shift)'))).toBe('Fires when the user presses z (Shift optional).');
    expect(describeRoute(parseRoute('[*] click'))).toBe('Fires when the user clicks anywhere, while the tool is in any phase.');
  });
});

describe('ROUTE_FIELD_DEFINITIONS.modifiers', () => {
  it('names the exception the matcher makes for a key route\'s own modifier', () => {
    expect(ROUTE_FIELD_DEFINITIONS.modifiers).toContain('keyHeld(Shift)');
    const shift = { kind: 'keyHeld' as const, key: 'Shift', phase: 'down' as const, altKey: false, ctrlKey: false, metaKey: false, shiftKey: true };
    expect(matchSpec(shift, routeToSpec(parseRoute('[*:*] keyHeld(Shift)')), false)).toBe(true);
  });
});

describe('describeRoute — a modifier mod also names', () => {
  it('says where an optional modifier is optional when mod requires its key on one platform', () => {
    const d = (r: string): string => describeRoute(parseRoute(`[*:*] click ${r}`));
    expect(d('+mod ?ctrl')).toBe('Fires when the user Mod-clicks anywhere (Ctrl optional on macOS).');
    expect(d('+mod ?meta')).toBe('Fires when the user Mod-clicks anywhere (Meta optional off macOS).');
    expect(d('?mod +ctrl')).toBe('Fires when the user Ctrl-clicks anywhere (Mod optional on macOS).');
    expect(d('?mod +meta')).toBe('Fires when the user Meta-clicks anywhere (Mod optional off macOS).');
    expect(d('+mod ?shift')).toBe('Fires when the user Mod-clicks anywhere (Shift optional).');
    expect(d('+mod ?shift ?ctrl')).toBe('Fires when the user Mod-clicks anywhere (Shift optional; Ctrl optional on macOS).');
  });
});
