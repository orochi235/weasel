import { describe, expect, it } from 'vitest';
import { type PrefGroup, type PrefSelection, PREF_ELSE } from '@weasel-js/prefs-schema';
import { recordValue } from './stamp';
import { make as makeLayers } from './store.layerWrites.fixture';
import { gates, LOOK, make, numberOf } from './store.origin.fixture';

const MODE = 'look.mode';
const E = PREF_ELSE;
const by = ($by: string) => ($in: Record<string, unknown>, ...rest: [unknown?]) => ({ $by, $in, ...(rest.length ? { [E]: rest[0] } : {}) });
const [where, mode] = [by('where'), by(MODE)];
/** A pref split by a selector the app names and then by one of the schema's own. */
const schema = (): PrefGroup => gates({ look: LOOK, n: numberOf({ scopes: [{ selector: 'where' }, { selector: MODE }] }) });
const at = (id: string): PrefSelection => ({ where: id, [MODE]: E });
const along = (id: string) => ({ at: at(id), cascade: [MODE] });

/** The same record in a store of one layer, and in `user` over one holding 2. */
const stores = (stored: unknown) => {
  const one = make(schema(), [['n', stored]]);
  const several = makeLayers(schema(), { user: { n: stored }, shipped: { n: 2 } });
  return [
    { store: one.store, layer: undefined, held: () => recordValue(one.cache.get('n')), behind: 40 },
    { store: several.store, layer: 'user', held: () => several.held().user, behind: 2 },
  ];
};

/** What `store` reads at each option, and where from: a split left holding nothing at the shared value makes no odds. */
const readings = ({ store, layer }: ReturnType<typeof stores>[number]) => ['onto', 'weasel', 'weasel/ui', E].flatMap((id) =>
  ['dark', 'light', E].map((option) => { const read = { at: { where: id, [MODE]: option }, layer }; return [store.get('n', read), store.origin('n', read)]; }));

describe('a reset cascading along some of the selectors it names', () => {
  it('clears an option whole, however those split it, and no other option', () => {
    const others = { onto: 7, 'weasel/ui': mode({ dark: 1 }) };
    for (const [id, own, left] of [
      [E, where(others, mode({ dark: 9 }, 5)), where(others)],
      [E, where(others, mode({ dark: 9, light: 8 })), where(others)],
      [E, where(others, 5), where(others)],
      ['weasel', where({ ...others, weasel: mode({ dark: 3, light: 4 }) }, 6), where(others, 6)],
      ['weasel', where({ ...others, weasel: mode({}, 5) }, 6), where(others, 6)],
      ['weasel', where({ ...others, weasel: 5 }, 6), where(others, 6)],
    ] as const) {
      for (const [i, each] of stores(own).entries()) {
        const { store, layer, behind } = each;
        const say = JSON.stringify([id, own, layer]);
        const read = { at: { where: id }, layer };
        expect(store.isAtReset('n', { ...along(id), layer }), say).toBe(false);
        const then = store.resetReading('n', { ...along(id), layer });
        store.reset('n', { ...along(id), layer });
        expect(readings(each), say).toEqual(readings(stores(left)[i]!));
        expect([then.value, store.get('n', read), store.isAtReset('n', { ...along(id), layer })], say).toEqual([id === E ? behind : 6, id === E ? behind : 6, true]);
      }
    }
  });

  it('keeps the other options of a selector named and not in the list, where the record is split the other way round', () => {
    for (const [id, own, left] of [
      [E, mode({ dark: where({ onto: 7 }, 3), light: where({}, 4) }, 5), mode({ dark: where({ onto: 7 }) })],
      ['weasel', mode({ dark: where({ onto: 7, weasel: 3 }) }, where({ weasel: 1 }, 5)), mode({ dark: where({ onto: 7 }) }, where({}, 5))],
    ] as const) {
      for (const [i, each] of stores(own).entries()) {
        const { store, layer } = each;
        store.reset('n', { ...along(id), layer });
        expect(readings(each), JSON.stringify([id, layer])).toEqual(readings(stores(left)[i]!));
        expect(store.isAtReset('n', { ...along(id), layer })).toBe(true);
      }
    }
  });

  it('is a plain reset for a name `at` leaves out, and a full cascade for all of them', () => {
    const own = where({ onto: 7 }, mode({ dark: 9 }, 5));
    for (const { store, layer, held } of stores(own)) {
      expect(store.resetReading('n', { at: { where: E }, cascade: [MODE], layer })).toEqual(store.resetReading('n', { at: { where: E }, layer }));
      store.reset('n', { at: at(E), cascade: ['nope'], layer });
      expect(held()).toEqual(where({ onto: 7 }, mode({ dark: 9 })));
      store.reset('n', { at: at(E), cascade: ['where', MODE], layer });
      expect(held()).toBeUndefined();
    }
  });

  it('is asked about with `cascade: true` too', () => {
    for (const { store, layer, behind } of stores(where({ onto: 7 }))) {
      const read = { at: at(E), layer };
      expect([store.isAtReset('n', read), store.isAtReset('n', { ...read, cascade: true })]).toEqual([true, false]);
      expect(store.resetReading('n', { ...read, cascade: true }).value).toBe(behind);
    }
  });

  it('is asked what other options than its own then read', () => {
    for (const { store, layer } of stores(where({ weasel: mode({ dark: 20 }, 21), 'weasel/ui': mode({ light: 8 }) }))) {
      const readAt = { where: 'weasel/ui' };
      const reset = { ...along('weasel/ui'), layer };
      expect([store.resetReading('n', reset).value, store.resetReading('n', { ...reset, readAt }).value]).toEqual([21, 20]);
      const then = store.resetReading('n', { ...reset, readAt });
      store.reset('n', reset);
      expect({ value: store.get('n', { at: readAt, layer }), origin: store.origin('n', { at: readAt, layer }) }).toEqual(then);
      expect(store.resetReading('n', { layer, readAt: { where: 'weasel' } }).value).toBe(layer ? 2 : 40);
      expect(then.origin.at).toEqual({ where: 'weasel', [MODE]: 'dark' });
    }
  });

  it('of a write, resets the options below along those alone', () => {
    for (const { store, layer, held } of stores(where({ onto: 7 }, mode({ dark: 9 }, 5)))) {
      store.set('n', 1, { ...along(E), layer });
      expect(held()).toEqual(where({ onto: 7 }, mode({}, 1)));
    }
  });
});
