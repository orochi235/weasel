# @weasel-js/select

Selection as a value: which ids a press selects, under toggle, range and anchor rules a surface
configures. No React, no DOM. An id is any value but `null` or `undefined`, which the types refuse:
`null` is what a selection with no anchor holds.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/select).

## Install

```sh
npm install @weasel-js/select
```

## Usage

```ts
import { intentOf, select, type Selection } from '@weasel-js/select';

// A list's convention: Cmd/Ctrl toggles a row, shift ranges from the anchor.
const policy = { mode: 'multiple', toggle: ['meta', 'ctrl'], range: 'shift' } as const;

let state: Selection<string> = { ids: ['b'], anchor: 'b' };
state = select(state, 'd', intentOf({ shift: true, meta: false, ctrl: false }, policy), {
  order: ['a', 'b', 'c', 'd'],          // what a range walks
  forceSingle: (id) => id === 'c',      // a locked row is selected only alone
});
// → { ids: ['b', 'd'], anchor: 'b' }
```

| intent | ids | anchor |
|---|---|---|
| `replace` | `[id]` | `id` |
| `alone` | `[id]`; every intent resolves to it on an id `forceSingle` holds | `id` |
| `toggle` | the selected ids `forceSingle` does not hold, with `id` added or removed | `id` |
| `range` | with `between`, the ids it gives for anchor and `id`, each once; without it, the ids from anchor to `id` in `order`; either way skipping those `forceSingle` holds, and `[id]` if there is no anchor or that leaves none | unchanged; `id` when it falls back to `[id]` |

`createSelectionStore` keeps ids outside a component, behind the `SelectionStore` contract that
`@weasel-js/core`'s `Scene` also satisfies.

## License

MIT
