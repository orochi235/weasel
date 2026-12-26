import { describe, it, expect } from 'vitest';
import { parseRoute } from './routeGrammar';
import { routeToSpec } from './routeToSpec';
import { matchSpec, type PhaseContext } from '../ui/match';
import { specificity } from '../ui/specificity';

const spec = (route: string) => routeToSpec(parseRoute(route));
const noMods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

describe('routeToSpec', () => {
  it('maps each pointer gesture to its spec kind', () => {
    expect(spec('[*:*] click').kind).toBe('click');
    expect(spec('[*:*] pointerDown').kind).toBe('pointerDown');
    expect(spec('[*:*] doubleClick').kind).toBe('doubleClick');
    expect(spec('[*:*] drag').kind).toBe('drag');
    expect(spec('[*:*] contextMenu').kind).toBe('contextMenu');
    expect(spec('[*:*] longPress').kind).toBe('longPress');
  });

  it('omits a wildcard target and an any-channel, any-phase slot, and keeps no empty mods', () => {
    expect(spec('[*:*] drag')).toEqual({ kind: 'drag' });
  });

  it('reads a modifier set to undefined as absent, as formatRoute does', () => {
    const parsed = parseRoute('[*:*] click');
    const s = routeToSpec({ ...parsed, modifiers: { shift: undefined } });
    expect(s).toEqual({ kind: 'click' });
  });

  it('keeps [*] as the self-channel atom it abbreviates', () => {
    const s = spec('[*] click => empty');
    expect(s.phase).toEqual([{ channel: '&', phase: '*' }]);
    const ambient: PhaseContext = { selfChannel: null, engagedChannels: new Set() };
    expect(matchSpec({ kind: 'click', ...noMods, bodyTarget: 'empty' }, s, false, ambient)).toBe(false);
    expect(matchSpec({ kind: 'click', ...noMods, bodyTarget: 'empty' }, spec('[*:*] click => empty'), false, ambient)).toBe(true);
    expect(specificity(s)[2]).toBeGreaterThan(specificity(spec('[*:*] click => empty'))[2]!);
  });

  it('reads a drag arg as its button, leaving primary implicit and keeping *', () => {
    expect(spec('[*:*] drag(primary)')).toEqual({ kind: 'drag' });
    expect(spec('[*:*] drag(middle)')).toEqual({ kind: 'drag', button: 'middle' });
    expect(spec('[*:*] drag(secondary)')).toEqual({ kind: 'drag', button: 'secondary' });
    expect(spec('[*:*] drag(*)')).toEqual({ kind: 'drag', button: '*' });
  });

  it('matches a drag spec only to a press of its button', () => {
    const press = (button?: 'middle') => ({ kind: 'pointerdown' as const, ...noMods, ...(button ? { pointerButton: button } : {}) });
    const ambient: PhaseContext = { selfChannel: null, engagedChannels: new Set() };
    expect(matchSpec(press(), spec('[*:*] drag'), false, ambient)).toBe(true);
    expect(matchSpec(press('middle'), spec('[*:*] drag'), false, ambient)).toBe(false);
    expect(matchSpec(press('middle'), spec('[*:*] drag(middle)'), false, ambient)).toBe(true);
    expect(matchSpec(press(), spec('[*:*] drag(middle)'), false, ambient)).toBe(false);
    expect(matchSpec(press('middle'), spec('[*:*] drag(*)'), false, ambient)).toBe(true);
    expect(matchSpec({ ...press('middle'), stage: 'press' }, spec('[*:*] pointerDown'), false, ambient)).toBe(false);
  });

  it('carries a target form through', () => {
    expect(spec('[*:*] click => empty')).toEqual({ kind: 'click', target: 'empty' });
    expect(spec('[*:*] drag => kind:rect:selected')).toEqual({ kind: 'drag', target: 'kind:rect:selected' });
  });

  it('rejects a target no TargetSpec form can hold', () => {
    expect(() => spec('[*:*] click => node')).toThrow(/target/);
  });

  it('turns required and optional modifiers into a ModSpec', () => {
    expect(spec('[*:*] drag +mod +alt ?shift')).toEqual({
      kind: 'drag', mods: { mod: true, alt: true, shift: 'optional' },
    });
  });

  it('keeps concrete phase atoms', () => {
    expect(spec('[initial,rect:engaged] drag').phase).toEqual([
      { channel: '&', phase: 'initial' },
      { channel: 'rect', phase: 'engaged' },
    ]);
  });

  it('maps a hover that leaves, and drops the move it is by default', () => {
    expect(spec('[*:*] hover(leave)')).toEqual({ kind: 'hover', motion: 'leave' });
    expect(spec('[*:*] hover(move)')).toEqual({ kind: 'hover' });
    expect(spec('[*:*] hover')).toEqual({ kind: 'hover' });
    expect(() => spec('[*:*] hover(*)')).toThrow(/concrete motion/);
  });

  it('maps a hover that keeps reporting while a button is held', () => {
    expect(spec('[*:*] hover ?held')).toEqual({ kind: 'hover', held: 'optional' });
    expect(spec('[*:*] hover(leave) +held ?shift')).toEqual({ kind: 'hover', motion: 'leave', held: true, mods: { shift: 'optional' } });
  });

  it('maps wheel and pinch directions, dropping the wildcard', () => {
    expect(spec('[*:*] wheel(up)')).toEqual({ kind: 'wheel', direction: 'up' });
    expect(spec('[*:*] wheel')).toEqual({ kind: 'wheel' });
    expect(spec('[*:*] pinch(out)')).toEqual({ kind: 'pinch', direction: 'out' });
  });

  it('reads a key arg through the key-route grammar', () => {
    expect(spec('[*:*] keyDown(z?shift) +mod')).toEqual({
      kind: 'key', key: 'z', mods: { mod: true, shift: 'optional' },
    });
  });

  it('names a key as the KeyboardEvent spells it, so keyHeld(Space) matches the space bar', () => {
    expect(spec('[*:*] keyHeld(Space)')).toEqual({ kind: 'keyHeld', key: ' ' });
    expect(spec('[*:*] keyDown(Esc)')).toEqual({ kind: 'key', key: 'Escape' });
    const space = { kind: 'keyHeld' as const, key: ' ', phase: 'down' as const, ...noMods };
    expect(matchSpec(space, spec('[initial] keyHeld(Space)'), false, { selfChannel: 'hand', engagedChannels: new Set() })).toBe(true);
  });

  it('maps fingers and MIME lists', () => {
    expect(spec('[*:*] multiTouchTap(3)')).toEqual({ kind: 'multiTouchTap', fingers: 3 });
    expect(spec('[*:*] drop(image/*|text/plain)')).toEqual({ kind: 'drop', types: ['image/*', 'text/plain'] });
    expect(spec('[*:*] paste')).toEqual({ kind: 'paste' });
  });

  it('splits a MIME list only at a "|" that is neither escaped nor inside a quoted parameter', () => {
    expect(spec('[*:*] paste(text/plain; name="draft|notes.txt")')).toEqual({ kind: 'paste', types: ['text/plain; name="draft|notes.txt"'] });
    expect(spec(String.raw`[*:*] drop(a\|b|image/*)`)).toEqual({ kind: 'drop', types: ['a|b', 'image/*'] });
  });

  it('rejects a key route that names a modifier the mod slot names too', () => {
    expect(() => spec('[*:*] keyDown(z?shift) +shift')).toThrow(/shift/);
    expect(() => spec('[*:*] keyDown(z?shift) ?shift')).toThrow(/shift/);
  });

  it('rejects an empty MIME glob in a list', () => {
    expect(() => spec('[*:*] drop(image/*|)')).toThrow(/MIME/);
  });

  it('rejects a paste that requires a modifier, which no paste event reports', () => {
    expect(() => spec('[*:*] paste(text/plain) +shift')).toThrow(/paste/);
    expect(spec('[*:*] paste ?shift')).toEqual({ kind: 'paste', mods: { shift: 'optional' } });
  });

  it('refuses a hand-built route that fills a slot its gesture lacks', () => {
    const base = { phases: [{ channel: '*', phase: '*' }] as const, modifiers: {} };
    expect(() => routeToSpec({ ...base, gesture: 'click', arg: undefined, target: '*', held: 'required' })).toThrow(/held/);
    expect(() => routeToSpec({ ...base, gesture: 'click', arg: 'up', target: '*' })).toThrow(/has no arg/);
    expect(() => routeToSpec({ ...base, gesture: 'keyDown', arg: 'a', target: 'kind:rect' })).toThrow(/has no target/);
    expect(routeToSpec({ ...base, gesture: 'hover', arg: 'move', target: '*', held: 'required' })).toEqual({ kind: 'hover', held: true });
  });

  it('rejects routes no GestureSpec can express', () => {
    expect(() => spec('[*:*] keyUp(a)')).toThrow(/keyUp/);
    expect(() => spec('[*:*] keyDown')).toThrow(/key/);
    expect(() => spec('[*:*] keyDown(*?shift)')).toThrow(/Asterisk/);
    expect(() => spec('[*:*] multiTouchTap')).toThrow(/fingers/);
  });

  it('drives matchSpec', () => {
    const ctx: PhaseContext = { selfChannel: 'pad', engagedChannels: new Set() };
    const s = spec('[initial] click => empty +shift');
    expect(matchSpec({ kind: 'click', ...noMods, shiftKey: true, bodyTarget: 'empty' }, s, false, ctx)).toBe(true);
    expect(matchSpec({ kind: 'click', ...noMods, bodyTarget: 'empty' }, s, false, ctx)).toBe(false);
  });

  it('ranks the same as the equivalent hand-written spec', () => {
    expect(specificity(spec('[engaged] drag => kind:rect +mod'))).toEqual(
      specificity({ kind: 'drag', target: 'kind:rect', mods: { mod: true }, phase: 'engaged' }),
    );
  });
});
