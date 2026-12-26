import { describe, it, expect } from 'vitest';
import {
  parseRoute, formatRoute, formatPhaseAtom,
  type ParsedRoute, type PhaseAtom,
} from './routeGrammar';
import { decodeMimeList } from './routeEscape';
import { routeToSpec } from './routeToSpec';

/** Shorthand for bare-channel phase atoms in test fixtures. */
const self = (p: PhaseAtom['phase']): PhaseAtom => ({ channel: '&', phase: p });

describe('parseRoute v3', () => {
  // ---- Basic shape ----

  it('parses a click with empty target and one modifier', () => {
    expect(parseRoute('[initial] click => empty +shift')).toEqual({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: 'empty', modifiers: { shift: 'required' },
    } satisfies ParsedRoute);
  });

  it('parses an optional modifier', () => {
    expect(parseRoute('[initial] keyDown(ArrowDown) ?shift')).toEqual({
      phases: [self('initial')], gesture: 'keyDown', arg: 'ArrowDown',
      target: undefined, modifiers: { shift: 'optional' },
    });
  });

  it('parses keyHeld with a key arg', () => {
    expect(parseRoute('[initial] keyHeld(Space)')).toEqual({
      phases: [self('initial')], gesture: 'keyHeld', arg: 'Space',
      target: undefined, modifiers: {},
    });
  });

  it('parses multiple modifier atoms', () => {
    expect(parseRoute('[initial] click => empty +mod ?shift')).toEqual({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: 'empty', modifiers: { mod: 'required', shift: 'optional' },
    });
  });

  it('parses a phase list', () => {
    expect(parseRoute('[initial,engaged] contextMenu => empty')).toEqual({
      phases: [self('initial'), self('engaged')], gesture: 'contextMenu',
      arg: undefined, target: 'empty', modifiers: {},
    });
  });

  it('parses [*] as bare-channel wildcard phase', () => {
    expect(parseRoute('[*] click => empty')).toEqual({
      phases: [self('*')], gesture: 'click', arg: undefined,
      target: 'empty', modifiers: {},
    });
  });

  // ---- Channel forms ----

  it('parses explicit & channel', () => {
    expect(parseRoute('[&:engaged] wheel').phases).toEqual([self('engaged')]);
  });

  it('parses named tool channel', () => {
    expect(parseRoute('[rect:engaged] wheel').phases).toEqual([
      { channel: 'rect', phase: 'engaged' },
    ]);
  });

  it('parses wildcard channel', () => {
    expect(parseRoute('[*:engaged] keyDown(Delete)').phases).toEqual([
      { channel: '*', phase: 'engaged' },
    ]);
  });

  it('parses fully loose channel:phase wildcard', () => {
    expect(parseRoute('[*:*] click').phases).toEqual([
      { channel: '*', phase: '*' },
    ]);
  });

  it('parses mixed phase list (bare + named channel)', () => {
    expect(parseRoute('[engaged,rect:engaged] wheel').phases).toEqual([
      self('engaged'),
      { channel: 'rect', phase: 'engaged' },
    ]);
  });

  // ---- Wildcards & elision ----

  it('omitted targetSlot resolves to "*" for hasTarget gestures', () => {
    expect(parseRoute('[initial] click')).toEqual({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: '*', modifiers: {},
    });
  });

  it('explicit "=> *" parses to the same shape as omitted target', () => {
    expect(parseRoute('[initial] click => *')).toEqual(parseRoute('[initial] click'));
  });

  it('omitted argSlot resolves to descriptor default for wheel', () => {
    expect(parseRoute('[initial] wheel')).toEqual({
      phases: [self('initial')], gesture: 'wheel', arg: '*',
      target: '*', modifiers: {},
    });
  });

  it('explicit "wheel(*)" parses to the same shape as omitted arg', () => {
    expect(parseRoute('[initial] wheel(*)')).toEqual(parseRoute('[initial] wheel'));
  });

  it('targetless gesture (keyDown) accepts modifiers without a target', () => {
    expect(parseRoute('[initial] keyDown(a) +mod')).toEqual({
      phases: [self('initial')], gesture: 'keyDown', arg: 'a',
      target: undefined, modifiers: { mod: 'required' },
    });
  });

  // ---- Whitespace tolerance ----

  it('accepts arbitrary whitespace between tokens', () => {
    const canonical = '[initial] click => empty +shift';
    const messy    = '[ initial ]   click   =>   empty   +shift';
    expect(parseRoute(messy)).toEqual(parseRoute(canonical));
  });

  it('accepts whitespace in phase list', () => {
    expect(parseRoute('[ initial , engaged ] click')).toEqual(
      parseRoute('[initial,engaged] click'),
    );
  });

  it('accepts whitespace around a phase atom\'s colon, reading the same channel', () => {
    expect(parseRoute('[rect :initial , * : engaged] wheel').phases).toEqual([
      { channel: 'rect', phase: 'initial' }, { channel: '*', phase: 'engaged' },
    ]);
  });

  it('preserves whitespace inside argSlot', () => {
    expect(parseRoute('[initial] keyDown( )')).toEqual({
      phases: [self('initial')], gesture: 'keyDown', arg: ' ',
      target: undefined, modifiers: {},
    });
  });

  // ---- Errors ----

  it('rejects empty phase list', () => {
    expect(() => parseRoute('[] click')).toThrow(/empty phase list/i);
  });

  it('rejects missing phase brackets', () => {
    expect(() => parseRoute('initial click')).toThrow(/phase.*bracket/i);
  });

  it('rejects unknown gesture name', () => {
    expect(() => parseRoute('[initial] bogus => empty')).toThrow(/unknown gesture/i);
  });

  it('rejects target slot on a no-target gesture', () => {
    expect(() => parseRoute('[initial] keyDown(a) => foo')).toThrow(/keyDown.*no target/i);
  });

  it('rejects arg slot on a no-arg gesture', () => {
    expect(() => parseRoute('[initial] click(foo) => empty')).toThrow(/click.*no arg/i);
  });

  it('rejects unknown enum arg value', () => {
    expect(() => parseRoute('[initial] wheel(sideways)')).toThrow(/sideways.*up.*down/i);
  });

  it('rejects unknown modifier name', () => {
    expect(() => parseRoute('[initial] click => empty +bogus')).toThrow(/unknown modifier/i);
  });

  it('rejects duplicate modifier in modSlot', () => {
    expect(() => parseRoute('[initial] click => empty +shift ?shift')).toThrow(/duplicate modifier/i);
    expect(() => parseRoute('[initial] click => empty +shift +shift')).toThrow(/duplicate modifier/i);
  });

  it('rejects each reserved sigil', () => {
    for (const sigil of ['!', '@', '#', '$', '%', '^', '&']) {
      expect(() => parseRoute(`[initial] click => empty ${sigil}shift`))
        .toThrow(/reserved/i);
    }
  });

  it('rejects an empty phase atom rather than dropping it', () => {
    expect(() => parseRoute('[initial,] click')).toThrow(/empty phase atom/i);
    expect(() => parseRoute('[,engaged] click')).toThrow(/empty phase atom/i);
    expect(() => parseRoute('[initial,,engaged] click')).toThrow(/empty phase atom/i);
  });

  it('rejects an empty arg slot, which reads as no slot to some gestures and no key to others', () => {
    expect(() => parseRoute('[initial] keyDown()')).toThrow(/empty arg/i);
    expect(() => parseRoute('[*:*] drop()')).toThrow(/empty arg/i);
  });

  it('rejects a target that starts with a reserved sigil', () => {
    expect(() => parseRoute('[*:*] click => *x')).toThrow(/reserved/i);
    expect(parseRoute('[*:*] click => *').target).toBe('*');
  });

  it('closes the arg slot at a paren that ends the arg, so ")" is a key', () => {
    expect(parseRoute('[*:*] keyDown()) +shift').arg).toBe(')');
    expect(parseRoute('[*:*] keyDown(()').arg).toBe('(');
    expect(parseRoute('[*:*] keyDown()?shift)').arg).toBe(')?shift');
    expect(parseRoute('[*:*] keyDown()?shift) +mod').arg).toBe(')?shift');
    expect(() => parseRoute('[*:*] keyDown() +shift')).toThrow(/empty arg/);
    expect(parseRoute('[*:*] carry(Palette (Shapes) Item) => empty').arg).toBe('Palette (Shapes) Item');
    expect(parseRoute('[*:*] wheel(up) => kind:a').arg).toBe('up');
  });

  it('reads a backslash before a delimiter as the value\'s own character', () => {
    // A carry type holding `) +`, which the raw slot would close at.
    expect(parseRoute(String.raw`[*:*] carry(Shapes (2D\) + 3D)`).arg).toBe('Shapes (2D) + 3D');
    expect(formatRoute({ phases: [{ channel: '*', phase: '*' }], gesture: 'carry', arg: 'Shapes (2D) + 3D', target: '*', modifiers: {} }))
      .toBe(String.raw`[*:*] carry(Shapes (2D\) + 3D)`);
    // A target holding a sigil.
    expect(parseRoute(String.raw`[*:*] click => affordance:layer:search\+replace +shift`)).toMatchObject({
      target: 'affordance:layer:search+replace', modifiers: { shift: 'required' },
    });
    expect(formatRoute({ phases: [{ channel: '*', phase: '*' }], gesture: 'click', arg: undefined, target: 'affordance:layer:search+replace', modifiers: {} }))
      .toBe(String.raw`[*:*] click => affordance:layer:search\+replace`);
    expect(parseRoute(String.raw`[*:*] click => a\ b\\`).target).toBe('a b\\');
  });

  it('keeps a target\'s escaped final whitespace or backslash, with or without modifiers or space after it', () => {
    for (const end of [' ', '\t', '\\']) {
      const target = `affordance:layer:notes${end}`;
      for (const modifiers of [{}, { shift: 'required' as const }]) {
        const r: ParsedRoute = { phases: [{ channel: '*', phase: '*' }], gesture: 'click', arg: undefined, target, modifiers };
        const text = formatRoute(r);
        expect(parseRoute(text), JSON.stringify(text)).toEqual(r);
        expect(parseRoute(`${text} \t `), JSON.stringify(text)).toEqual(r);
      }
    }
    // Unescaped, trailing whitespace is the route's own and goes.
    expect(parseRoute('[*:*] click => affordance:handle  ').target).toBe('affordance:handle');
    expect(parseRoute(String.raw`[*:*] click => affordance:handle\  +shift`).target).toBe('affordance:handle ');
  });

  it('closes the arg slot only at a paren the whole target introducer "=>" follows, not a bare "="', () => {
    const r = parseRoute('[*:*] carry(Palette (2D)=draft)');
    expect(r.arg).toBe('Palette (2D)=draft');
    expect(formatRoute(r)).toBe('[*:*] carry(Palette (2D)=draft)');
    expect(parseRoute(formatRoute(r))).toEqual(r);
    expect(parseRoute('[*:*] carry(a)=> kind:x')).toMatchObject({ arg: 'a', target: 'kind:x' });
    expect(parseRoute('[*:*] carry(a) => kind:x')).toMatchObject({ arg: 'a', target: 'kind:x' });
  });

  it('reads a quoted MIME parameter as opaque to the closing paren and the "|" split', () => {
    const r = parseRoute('[*:*] paste(text/plain; name="draft (1)+notes.txt")');
    expect(r.arg).toBe('text/plain; name="draft (1)+notes.txt"');
    expect(formatRoute(r)).toBe('[*:*] paste(text/plain; name="draft (1)+notes.txt")');
    expect(parseRoute('[*:*] paste(text/plain; name="draft|notes.txt")').arg).toBe('text/plain; name="draft|notes.txt"');
  });

  it('keeps a quoted MIME parameter whole in an arg slot that closes only with its backslashes read as themselves', () => {
    // The slot closes only at the final `)`, the backslash before it read as itself; the quotes stay opaque.
    const pipe = parseRoute(String.raw`[*:*] carry(text/plain; name="draft|notes" \)`);
    expect(decodeMimeList(pipe.arg!)).toEqual(['text/plain; name="draft|notes" \\']);
    expect(routeToSpec(pipe)).toMatchObject({ types: ['text/plain; name="draft|notes" \\'] });
    const paren = parseRoute(String.raw`[*:*] paste(text/plain; name="a) +b" \) +shift`);
    expect(decodeMimeList(paren.arg!)).toEqual(['text/plain; name="a) +b" \\']);
    expect(paren.modifiers).toEqual({ shift: 'required' });
    expect(parseRoute(formatRoute(paren))).toEqual(paren);
  });

  it('reads every route that needed no escape as it always did', () => {
    expect(parseRoute(String.raw`[*:*] keyDown(\)`).arg).toBe('\\');
    expect(parseRoute(String.raw`[*:*] keyDown(\) +shift`)).toMatchObject({ arg: '\\', modifiers: { shift: 'required' } });
    expect(parseRoute(String.raw`[*:*] keyDown(\?shift)`).arg).toBe('\\?shift');
    expect(parseRoute('[*:*] keyDown(?)').arg).toBe('?');
    expect(parseRoute('[*:*] carry(Palette (Shapes) Item)').arg).toBe('Palette (Shapes) Item');
    expect(formatRoute(parseRoute(String.raw`[*:*] keyDown(\)`))).toBe(String.raw`[*:*] keyDown(\)`);
  });

  it('rejects a key route routeToSpec would refuse, so no description reads it as a shortcut', () => {
    expect(() => parseRoute('[*:*] keyDown(z?shift) +shift')).toThrow(/both name shift/);
    expect(() => parseRoute('[*:*] keyUp(z?shift) ?shift')).toThrow(/both name shift/);
    expect(() => parseRoute('[*:*] keyDown(z?cape)')).toThrow(/unknown optional modifier/);
    expect(parseRoute('[*:*] keyDown(z?shift) +mod').arg).toBe('z?shift');
  });

  it('rejects unbalanced argSlot parens', () => {
    expect(() => parseRoute('[initial] keyDown(ArrowDown')).toThrow(/unbalanced|paren/i);
  });

  // ---- Channel-form errors ----

  it('rejects unknown phase value', () => {
    expect(() => parseRoute('[bogus] click')).toThrow(/unknown phase/i);
    expect(() => parseRoute('[rect:bogus] wheel')).toThrow(/unknown phase/i);
  });

  it('rejects empty channel before ":"', () => {
    expect(() => parseRoute('[:engaged] wheel')).toThrow(/empty channel/i);
  });

  it('reads a channel holding ":" up to the atom\'s last ":"', () => {
    expect(parseRoute('[stencil:box:engaged] wheel').phases).toEqual([{ channel: 'stencil:box', phase: 'engaged' }]);
    expect(() => parseRoute('[a:b:c] wheel')).toThrow(/unknown phase "c"/);
  });

  it('rejects channel named with a reserved phase keyword', () => {
    expect(() => parseRoute('[initial:engaged] wheel')).toThrow(/reserved phase keyword/i);
    expect(() => parseRoute('[engaged:initial] wheel')).toThrow(/reserved phase keyword/i);
  });

  it('rejects a channel no tool can register, such as one holding "["', () => {
    expect(() => parseRoute('[[rect:initial] click')).toThrow(/channel "\[rect" holds "\["/);
    expect(parseRoute('[stencil:box:initial] click').phases).toEqual([{ channel: 'stencil:box', phase: 'initial' }]);
  });

  it('rejects channel id starting with reserved sigil', () => {
    expect(() => parseRoute('[!foo:engaged] wheel')).toThrow(/reserved sigil/i);
    expect(() => parseRoute('[@bar:*] wheel')).toThrow(/reserved sigil/i);
  });
});

describe('parseRoute — a held pointer on hover', () => {
  it('reads ?held and +held as whether a button may or must be held', () => {
    expect(parseRoute('[*] hover ?held')).toEqual({
      phases: [self('*')], gesture: 'hover', arg: 'move', target: '*', modifiers: {}, held: 'optional',
    } satisfies ParsedRoute);
    expect(parseRoute('[*] hover(leave) +held ?alt')).toMatchObject({
      arg: 'leave', held: 'required', modifiers: { alt: 'optional' },
    });
  });

  it('rejects held on any gesture but hover, and twice', () => {
    expect(() => parseRoute('[*] drag ?held')).toThrow(/held/);
    expect(() => parseRoute('[*] hover ?held +held')).toThrow(/duplicate/);
  });

  it('formats held after the modifiers, and round-trips', () => {
    const r = parseRoute('[*] hover => empty ?shift ?held');
    expect(formatRoute(r)).toBe('[*] hover => empty ?shift ?held');
    expect(parseRoute(formatRoute(r))).toEqual(r);
  });
});

describe('formatRoute v3 (canonical form)', () => {
  it('emits one space after "]"', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: 'empty', modifiers: { shift: 'required' },
    })).toBe('[initial] click => empty +shift');
  });

  it('emits two spaces around "=>"', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: 'selected-body', modifiers: {},
    })).toBe('[initial] click => selected-body');
  });

  it('emits space before each mod atom', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: 'empty', modifiers: { mod: 'required', shift: 'optional' },
    })).toBe('[initial] click => empty +mod ?shift');
  });

  it('elides "=> *" for hasTarget gestures', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: '*', modifiers: {},
    })).toBe('[initial] click');
  });

  it('elides default arg for wheel', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'wheel', arg: '*',
      target: undefined, modifiers: {},
    })).toBe('[initial] wheel');
  });

  it('keeps explicit non-default arg', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'wheel', arg: 'up',
      target: undefined, modifiers: {},
    })).toBe('[initial] wheel(up)');
  });

  it('emits no spaces in phase list commas', () => {
    expect(formatRoute({
      phases: [self('initial'), self('engaged')], gesture: 'contextMenu', arg: undefined,
      target: '*', modifiers: {},
    })).toBe('[initial,engaged] contextMenu');
  });

  it('emits [*] for bare-channel wildcard phase', () => {
    expect(formatRoute({
      phases: [self('*')], gesture: 'click', arg: undefined,
      target: '*', modifiers: {},
    })).toBe('[*] click');
  });

  it('emits named channels in explicit channel:phase form', () => {
    expect(formatRoute({
      phases: [{ channel: 'rect', phase: 'engaged' }], gesture: 'wheel',
      arg: '*', target: undefined, modifiers: {},
    })).toBe('[rect:engaged] wheel');
  });

  it('emits wildcard channel in explicit form', () => {
    expect(formatRoute({
      phases: [{ channel: '*', phase: 'engaged' }], gesture: 'keyDown',
      arg: 'Delete', target: undefined, modifiers: {},
    })).toBe('[*:engaged] keyDown(Delete)');
  });

  it('emits fully-loose [*:*]', () => {
    expect(formatRoute({
      phases: [{ channel: '*', phase: '*' }], gesture: 'click',
      arg: undefined, target: '*', modifiers: {},
    })).toBe('[*:*] click');
  });

  it('canonical mod-atom order: mod, shift, alt, ctrl, meta', () => {
    expect(formatRoute({
      phases: [self('initial')], gesture: 'click', arg: undefined,
      target: 'empty',
      modifiers: { meta: 'required', alt: 'optional', shift: 'required' },
    })).toBe('[initial] click => empty +shift ?alt +meta');
  });
});

describe('formatPhaseAtom', () => {
  it('elides & channel', () => {
    expect(formatPhaseAtom(self('engaged'))).toBe('engaged');
    expect(formatPhaseAtom(self('initial'))).toBe('initial');
    expect(formatPhaseAtom(self('*'))).toBe('*');
  });
  it('keeps named channels explicit', () => {
    expect(formatPhaseAtom({ channel: 'rect', phase: 'engaged' })).toBe('rect:engaged');
    expect(formatPhaseAtom({ channel: '*', phase: 'engaged' })).toBe('*:engaged');
    expect(formatPhaseAtom({ channel: '*', phase: '*' })).toBe('*:*');
  });
});

describe('parseRoute / formatRoute round-trip', () => {
  it('every canonical example round-trips', () => {
    const examples = [
      '[initial] click',
      '[initial] click => empty',
      '[initial] click => empty +shift',
      '[initial] click => selected-body +mod',
      '[initial] keyDown(ArrowDown) ?shift',
      '[initial] keyHeld(Space)',
      '[*:initial] keyHeld(Space) +shift',
      '[initial] wheel(up)',
      '[initial] wheel',
      '[initial,engaged] contextMenu',
      '[*] click',
      '[initial] click => empty +mod ?shift',
      // Channel-form examples (new in this revision):
      '[engaged] wheel',
      '[rect:engaged] wheel',
      '[*:engaged] keyDown(Delete)',
      '[*:*] click',
      '[engaged,rect:engaged] wheel',
    ];
    for (const r of examples) {
      expect(formatRoute(parseRoute(r))).toBe(r);
    }
  });

  it('`[&:engaged]` round-trips back to shorthand `[engaged]`', () => {
    // Source uses explicit `&:`; canonical form elides it.
    expect(formatRoute(parseRoute('[&:engaged] wheel'))).toBe('[engaged] wheel');
  });
});

describe('formatRoute idempotence', () => {
  const CANONICAL = [
    '[initial] wheel(up) +mod',
    '[initial] keyDown(Delete)',
    '[initial] keyDown',
    '[*:*] drop',
    '[*:*] paste',
    '[initial] multiTouchTap',
    '[initial] multiTouchTap(3)',
    '[initial] drag => kind:app:note',
  ];
  it.each(CANONICAL)('round-trips %s unchanged', (route) => {
    expect(formatRoute(parseRoute(route))).toBe(route);
  });
  it('elides an explicit wildcard arg', () => {
    expect(formatRoute(parseRoute('[*:*] drop(*)'))).toBe('[*:*] drop');
    expect(formatRoute(parseRoute('[engaged] wheel(*)'))).toBe('[engaged] wheel');
  });
});
