/** A form bound to one scope or one layer of a real store, for the tests of what it draws. Test-only. */
import { useState } from 'react';
import { act } from '@testing-library/react';
import { openPrefsSync, PREF_ELSE, type PrefGroup, type PrefLeaf, type PrefsStore } from '@weasel-js/prefs';
import { usePrefsState } from '@weasel-js/prefs/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons } from '../../testing/withIcons';
import { PrefsForm, type PrefsFormProps } from './index';

type Records = Record<string, unknown>;

/** `weasel/ui/kit` follows `weasel/ui`, which follows `weasel`. */
export const parentOf = (id: string): string | undefined => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : undefined);
export const BY_WHERE = { scopes: [{ selector: 'where' }] };
export const leaf = (kind: string, name: string, def: unknown, extra: object = {}): PrefLeaf =>
  ({ kind, name, description: '', default: def, ...extra }) as PrefLeaf;
export const number = (name: string, extra: object = {}): PrefLeaf => leaf('number', name, 40, { ...BY_WHERE, ...extra });
export const root = (children: PrefGroup['children']): PrefGroup => ({ name: 'Prefs', admits: ['where'], children });
/** A value split by `where`, with the shared one where it is given. */
export const where = ($in: Records, ...shared: [unknown?]) => ({ $by: 'where', $in, ...(shared.length ? { [PREF_ELSE]: shared[0] } : {}) });

const memory = (held: Records = {}) => createMemoryAdapter(new Map(Object.entries(held)));

/** A store of one layer holding `held`. */
export const storeOf = (schema: PrefGroup, held: Records = {}, parents: (id: string) => string | undefined = parentOf): PrefsStore<PrefGroup> =>
  openPrefsSync(schema, { storage: memory(held), prefix: '', lineage: { where: parents } }) as PrefsStore<PrefGroup>;

/** A store of `project` over `user` over `shipped`, which takes no write. Any may lock. */
export const layeredOf = (schema: PrefGroup, held: { project?: Records; user?: Records; shipped?: Records } = {}, shippedLocks: readonly string[] = []): PrefsStore<PrefGroup> =>
  openPrefsSync(schema, {
    layers: [
      { name: 'project', label: 'Project', canLock: true, storage: memory(held.project) },
      { name: 'user', label: 'User', canLock: true, storage: memory(held.user) },
      { name: 'shipped', label: 'Shipped', canLock: true, values: held.shipped ?? {}, locks: shippedLocks },
    ],
    writes: 'user', lineage: { where: parentOf },
  }) as PrefsStore<PrefGroup>;

interface Place { option?: string; layer?: string }
interface Opts extends Place {
  /** The form is on one option of `where`, or its shared value. */
  scoped?: boolean;
  label?: (id: string) => string | undefined;
  /** Leave the switches out, as an app that has none does. */
  fixed?: boolean;
  props?: Partial<PrefsFormProps>;
}

/** Draws a form over `store` with a switch of its own, as an app has. */
export function drawForm(store: PrefsStore<PrefGroup>, { option, layer, scoped = true, label, fixed, props }: Opts = {}) {
  const went: Place[] = [];
  let move: (to: Place) => void = () => {};
  let give: (next: Partial<PrefsFormProps>) => void = () => {};
  function App() {
    const [place, setPlace] = useState<Place>({ option, layer });
    const [more, setMore] = useState<Partial<PrefsFormProps>>(props ?? {});
    move = (to) => setPlace((was) => ({ ...was, ...to }));
    give = setMore;
    const { form } = usePrefsState(store, { layer: place.layer, ...(scoped ? { scope: { selector: 'where', option: place.option, label: label ?? ((id) => id) } } : {}) });
    const go = (to: Place): void => { went.push(to); move(to); };
    return (
      <PrefsForm {...form} layout="list" {...more}
        {...(fixed ? {} : { onScopeChange: (to) => go({ option: to }), onLayerChange: (to) => go({ layer: to }) })} />
    );
  }
  const view = renderWithIcons(<App />);
  const slot = (path: string): HTMLElement | null => view.container.querySelector(`[data-pref-leaf][data-pref-path="${path}"]`);
  return {
    ...view,
    went,
    goTo: (to: Place) => act(() => move(to)),
    give: (next: Partial<PrefsFormProps>) => act(() => give(next)),
    slot,
    /** What the row at `path` says of where its value comes from. */
    note: (path: string): string | undefined => slot(path)?.querySelector('[data-pref-note]')?.textContent || undefined,
    follows: (path: string): boolean => slot(path)!.hasAttribute('data-pref-follows'),
    form: () => view.container.querySelector<HTMLElement>('[data-pref-form]')!,
  };
}
