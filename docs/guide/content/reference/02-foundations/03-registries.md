---
packages: [registry]
---

# 2.3 Registries

`@weasel-js/registry` is the package at the bottom of the dependency graph: the keyed store every kit registry
is built on, the rules an extension table follows, and the small shared pieces a store needs (an emitter, an
equality test, a timer). It has no React, no DOM, and no dependency.

Most weasel packages use it. A package that depends on no other weasel package inlines the parts it
uses rather than listing it ([§1.2](../01-orientation/02-packages.md#peers)). The list of every registry in
the kit, with its scope and rule, is [§15.3](../15-extending/03-the-registry-catalog.md).

## A reflectable store

`createReflectable<V, K = string>(options?)` makes a keyed store that keeps its own read-only face. It holds
only the part every registry shares: validation, lookup fallbacks, and lifecycle stay with the registry that
embeds it. That registry writes through `push`, `set`, and `delete`, and hands out the store's `reflection`.

### `Reflection`

The read-only face. Every kit registry hands one out, so a debug overlay or a conflict check walks any of
them the same way.

| Member | What it answers |
|---|---|
| `name` | What the registry holds, in a few plain words (`'paint kinds'`), when it was given one. |
| `get(key)` | The live value, or `undefined`. |
| `has(key)` | Whether the key holds a registrant. |
| `entries()` | Every key's live registrant, in the order each key was first registered. The same frozen array until the next change. |
| `subscribe(listener)` | Calls `listener` after every change. Returns the unsubscribe. |
| `getVersion()` | A number that advances on every change. |

`subscribe`, `getVersion`, and `entries` are shaped for `useSyncExternalStore`.

Each entry is a `ReflectedEntry`:

| Field | What it is |
|---|---|
| `key` | The key. |
| `value` | The live value. |
| `source` | Who registered it (`'kit'`, a package, a plugin id), when the registrant said. Reported, never interpreted. |
| `rank`, `fallback` | As the registrant was pushed. See below. |
| `live` | The registrant itself: one frozen object for as long as it is registered, and the one `shadowed` lists once it is displaced. It identifies the registrant to `release`. |
| `shadowed` | The registrants beneath the live one, lowest rank first and oldest first within a rank. A non-empty list means two registrants claimed one key. |

`createValuesReader(reflection)` returns a function that reads the live values as one frozen array, the same
array until the entries change.

### Writing

| Method | What it does |
|---|---|
| `push(key, value, options?)` | Registers `value` over whatever `key` holds and returns its release. Registrants stack. |
| `set(key, value, options?)` | Replaces the key's live registrant in place, as `Map.set` does, for a registry where a second registration means "newer version" and not "override". The replacement takes the rank and the fallback mark of the one it replaces, and no conflict is recorded. Returns a release that does nothing once a later `set` replaced it. |
| `replace(key, registrant, value)` | Puts `value` where that registrant stands, live or shadowed, keeping its place, source, rank, and fallback mark. Returns the new registrant, or `undefined` when the old one was gone. |
| `release(key, registrant)` | Removes exactly that registrant, live or shadowed. Returns whether it was there. |
| `delete(key)` | Drops every registrant of the key. Returns whether there was one. |
| `clear()` | Drops everything. |
| `bump()` | Announces a change the store cannot see: a registered value mutated in place. |
| `batch(fn)` | Runs `fn` and announces whatever it changed as one change: one version step and one notification, or none. Nests; the outermost call announces. |
| `stack(key)` | Every registrant of the key, the live one last. A frozen array, the same one until the key changes, read without building the store's entries. |

### Stacking and release

A key's registrants stack, and the top of the stack is live.

- **Each `push` returns its own release.** Releasing the live registrant uncovers the one it displaced.
  Releasing a displaced one removes only it. A second call of a release does nothing.
- **Rank orders the stack before age does.** A newer registrant goes over every one of its rank or lower and
  under every one ranked higher (`rank`, default 0). So an override pushed at a higher rank stays live over
  registrants that arrive after it. A `rank` of `NaN` throws a `RangeError`.
- **A `fallback` is an engine default, meant to be replaced.** Pushing over a fallback, or at a higher rank,
  is a deliberate override.
- **Anything else is a clash.** A push over a registrant of the same rank that is not a fallback, holding a
  different value, warns once in development per key and pair of sources. The newer one still goes live.

| `ReflectableOptions` | Default | Effect |
|---|---|---|
| `name` | | Reported by the reflection, and leads the store's development warnings. |
| `layered` | `false` | Registrants of one key are layers by design: a push over a live one is never a clash and draws no warning. The action and dep registries are made this way. |
| `holdPlace` | `false` | A key whose last registrant is released keeps its place in registration order until the current microtasks have run. Releasing one and pushing its replacement in the same tick, as a React effect re-running does, leaves the key where it was. Until then the key reads as absent. |

## Extension registries

`createExtensionRegistry<V>({ kind, parent?, same? })` makes a host's table of extensions by string id: op
factories, shader sources. Where a reflectable store stacks overrides, an extension registry refuses them
unless asked. Every one follows the same rules:

- **Idempotent.** Registering the value an id already resolves to is no change. Each such call returns its
  own release, and the id stays until every one of them has run.
- **Explicit replacement.** Registering a different value under a taken id throws `ExtensionConflictError`,
  in development and production alike, unless the call passes `replace: true`. Registrations of the value it
  displaces stop holding the id.
- **Disposal.** `register` returns the release. A release after a replacement, or a second call of one, does
  nothing.
- **Scoped.** A registry made with a `parent` resolves its own ids first and then the parent's. A parent
  never sees its children, so its own registration is never refused for an id a child holds; the child's
  value goes on shadowing it.

| Option | Default | Meaning |
|---|---|---|
| `kind` | Required | What the registry holds, for error messages and its reflection's `name`: `'op factory'`, `'shader program'`. |
| `parent` | `null` | Resolved second, for every id this registry does not hold itself. |
| `same` | `Object.is` | Whether two values are the same registration. |

An `ExtensionRegistry<V>` is itself a `Reflection<V>` over every id it resolves, its parent's included, and
adds:

| Member | What it does |
|---|---|
| `register(id, value, options?)` | Registers and returns the release. `options` is `{ replace?, source? }`. An `undefined` value throws a `TypeError`. |
| `parent` | The registry this one falls back to, or `null`. |
| `own` | A `Reflection` of this registry's own ids, without its parent's. |
| `clear()` | Drops every registration this registry holds itself; outstanding releases do nothing after. |

A child that registers a value its parent already resolves the id to holds it through the parent, without a
copy. The hold follows a replacement in the parent, and if the parent drops the id the child takes it over.

Hosts that should not see each other's extensions each make their own registry. Hosts that should share
them hold one, or children of one.

## Notifying

| Export | What it is |
|---|---|
| `createEmitter<TArgs>()` | A subscribe and notify pair for a store to build on. `subscribe(listener)` returns that subscription's own unsubscribe: a listener subscribed twice is called once per emit, and stays until both subscriptions end. `emit(...args)` calls every listener held when the call began, in subscription order. `size` is how many are held. |
| `createChangeBatch(announce, options?)` | The batching half of a store. `changed()` calls `announce`, or waits inside a `batch(fn)`, whose outermost call announces once when it ends. A change made while `announce` runs is announced after it returns, or inside it with `nested: true`. |
| `createKeyedEmitter<K, TArgs>()` | The same semantics for listeners filed by key: `subscribe(key, listener)`, `emit(key, ...args)`, `clear(key)`, `size(key)`. A key is held only while it has listeners. |
| `createValueStore(initial, same?)` | A store of one value (`get`, `set`, `subscribe`) that notifies only when a write changes it. `same` decides what a change is and defaults to `Object.is`. |

Two rules hold for every emit: a listener that subscribes during a pass waits for the next one, and one
unsubscribed before its turn is not called; and a listener that throws does not stop the others or throw
into whatever caused the notify. The error goes to `console.error`.

Kit stores notify through `createEmitter` and never keep a listener set of their own.

## Shared pieces

### Equality and keys

| Export | What it is |
|---|---|
| `deepEqual(a, b, options?)` | Structural equality over plain arrays and plain objects from any realm, comparing each own enumerable key, symbols included. Every other value (a function, a class instance, a `Date`, a `Map`) equals only itself. Cycles compare by shape. `undefinedAsAbsent` reads a key holding `undefined` the same as an absent one (default `false`). |
| `sameList(a, b, same?)` | Whether two lists hold equal elements in the same order. `same` defaults to `Object.is`. |
| `compositeKey(parts)` | One string for a tuple of strings, numbers, booleans, `null`, and `undefined`, which no other tuple shares. |
| `identityKeyOf(v)` | A string naming a value for a cache key: its type and value when primitive, and a serial of its own when an object, a function, or a symbol. |
| `freshId(base, taken, options?)` | The first of `base`, `base-1`, `base-2`, … that `taken.has` does not hold. `from` sets the first number (default 1), `sep` the separator (default `'-'`), and `bare` tries the base alone first. |

Equality in the kit goes through `deepEqual` and `sameList`, never `JSON.stringify`, which is sensitive to
key order and drops keys holding `undefined`.

### Records read from outside

| Export | What it is |
|---|---|
| `isPlainObject(value)` | Whether a value is a plain object, a literal or `Object.create(null)`, from any realm. |
| `isPlainPrototype(proto)` | Whether `proto` is `null` or some realm's `Object.prototype`. |
| `getOwn(record, key)` | `record[key]` only when the record holds the key itself. A key read from outside may name an `Object.prototype` member (`constructor`, `toString`). |
| `hasOwnKey(table, key)` | `key in table` counting only own keys, narrowing `key` to them. |
| `setOwn(record, key, value)` | Assigns as an own property. A plain assignment to `__proto__` would change the prototype instead. |
| `isFiniteNumber(value)` | `Number.isFinite` as a type guard. |
| `finiteOr(value, fallback)` | `value` when it is a finite number, else `fallback`. |

### `MIXED`

`MIXED` is the kit-wide sentinel for "these values disagree": a property aggregated across a multi-node
selection, or a text style aggregated across the runs in a range. It is one unique symbol, typed `Mixed`.
Because a second copy of the package would mint a different symbol, a package that inlines registry never
uses it.

### Time and async

| Export | What it is |
|---|---|
| `after(ms, fn)` | Runs `fn` once `ms` have passed, as `setTimeout` would, but waits out an `ms` longer than one timer holds (`LONGEST_TIMER_MS`, 2^31 − 1) and never fires for `Infinity`. A negative `ms` is no wait. Returns the function that cancels it. See [§1.4](../01-orientation/04-conventions.md#frame-loops-and-timers). |
| `createClaims()` | One slot that several owners claim. `claim(value)` returns a `Claim` whose `set(value)` changes that owner's value in place, whose `raise()` makes it the newest, and whose `release()` leaves. `current()` reads the newest owner's value and `all()` every owner's, oldest first; `subscribe(listener)` hears each change. A component claims through `useClaim`, in `@weasel-js/react`. |
| `createHolds(begin?)` | Keys kept while anyone holds them. `hold(key)` returns that hold's own release, and the key goes when its last hold is released. `begin(key)` runs on a key's first hold, and what it returns runs after the last release. `has(key)`, `keys()` (in the order each was first held), and `size` read what is held. |
| `createLatest()` | Guards an async answer against a later request. `take()` starts a request and returns a check that answers whether it is still the newest one started; `drop()` retires every ticket taken so far. |
| `createPart(make)` | A reader of a part each owner gets once: the first read of an owner makes its part, and every later read returns the same one. Parts are held weakly. `make` takes the owner alone. |

### Development

| Export | What it is |
|---|---|
| `isDev()` | Whether to emit development diagnostics. It reads the bare `process.env.NODE_ENV`, the only form a bundler's define replaces. Where nothing defined it, the answer is dev. |
| `createWarnOnce(cap = 256)` | A `console.warn` that, in development only, says each message once, or once per `key` when given one. It keeps the last `cap` messages. |

### Text

| Export | What it is |
|---|---|
| `matchQuery(query, entry)` | The one text search every registry's finder shares. `entry` is a `Findable`: `{ text, tags? }`. A field matches when it contains the query, ignoring case and how accented letters are encoded; text is tried before tags. Returns `{ by: 'text' }`, `{ by: 'tag', tag }`, or `null`. An empty query matches everything. |
| `foldText(s)` | A string as text is searched: case-folded and composed. |
| `hasTag(tags, tag)` | Whether `tags` holds `tag` exactly. |
| `escapeAttr(s)`, `escapeText(s)` | Escaping for XML written by hand. Characters XML 1.0 cannot hold are written as U+FFFD, and a vertical tab or form feed becomes a newline. `holdsNonXmlChar(s)` says whether a string holds one. |
| `codePointFloor(s, at)`, `isOneChar(text)` | Cutting and counting by code point, so a surrogate pair is never split. |

### The rest

`appendAll(out, items)` pushes every item without a spread call, which overflows the stack past a few
hundred thousand arguments. `GRADES` is the list of grades (`info`, `success`, `warn`, `danger`) that the
`grade` appearance prop takes ([§1.4](../01-orientation/04-conventions.md#appearance-props)).

## Read from

`packages/registry/src/index.ts`, `reflectable.ts`, `extensionRegistry.ts`, `emitter.ts`, `holds.ts`, `claims.ts`, `valueStore.ts`,
`deepEqual.ts`, `sameList.ts`, `compositeKey.ts`, `part.ts`, `freshId.ts`, `isPlainObject.ts`, `getOwn.ts`,
`setOwn.ts`, `isFiniteNumber.ts`, `mixed.ts`, `after.ts`, `latest.ts`, `isDev.ts`, `warnOnce.ts`, `match.ts`,
`xmlEscape.ts`, `codePoint.ts`, `appendAll.ts`, and `grade.ts`; `docs/conventions.md` ("Stores notify through
`createEmitter`", "Bundling registry"); and `docs/concepts.md` for which registries are `layered` (2026-12-12).
