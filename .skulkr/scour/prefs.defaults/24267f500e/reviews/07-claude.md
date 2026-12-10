## usePrefGroup's setter replaces a map- or paint-valued leaf whole, though its patch type accepts a part of one
- where: packages/prefs/src/hooks.ts:56 (usePrefGroup, set/write)
- scenario: a group holding a `map` leaf `shortcuts` worth `{ save: 'Mod+S', open: 'Mod+O' }`; `setGroup({ shortcuts: { save: 'Mod+Shift+S' } })` type-checks, since `PrefGroupPatch` admits a partial patch for any `V[K] extends Record<string, unknown>`, and the docstring says the setter merges part of a value. At runtime only `leaf.kind === 'object'` goes through `merged`; the map leaf is `store.set` to `{ save: 'Mod+Shift+S' }` and `open` is lost. The same holds for a paint or an app kind whose value is a plain object. Either merge every plain-object value the type lets through as a part, or narrow `PrefGroupPatch` so only object leaves and nested groups take a partial.
- evidence: read
- severity: medium
- fix: packages/prefs/src/hooks.ts
- size: function
- cause: patch type and runtime merge rule disagree
- confidence: likely

## A value a migration carries onto a path overwrites a newer record there unless that record is a value at the target version
- where: packages/prefs/src/migrate.ts:85 (runPrefsMigrations, step loop) and :125 (final write)
- scenario: target 3. Record `b` is stamped 2 (written by a newer writer); record `a` is stamped 0; migration 0 renames `a` → `b`. `due` holds only `a`, the migration sets `due.b`, and the loop does `records.set('b', …)` / `at.set('b', 1)`. `b`'s own version-2 value is discarded and replaced by `a`'s value run through migrations 1–2. Likewise, an auto mark `{ $at: 3, $auto: true }` at `b` is not in `current` (which only holds value records), so the final loop writes the carried value over it. The comment at :125 states the rule as "a record already at this version is newer than anything a migration carried onto its path"; it is applied only to value records at the target, not to a behind-but-newer record or a current auto mark.
- evidence: read
- severity: low
- size: function
- cause: collision check covers only `current`
- confidence: likely

## Releasing a bridge's attributes removes an attribute the host already had before any bridge claimed it
- where: packages/prefs/src/hostAttributes.ts:12 (show), :35 (releaseAttributes)
- scenario: a page stamps `<html data-wzl-kit-mode="dark">` at build time (`createDefaultsSource` + `prefsCssAttributes`, the build-time use `defaultsSource.ts` names). `<KitSettingsFromPrefs css>` mounts, claims the name, and on unmount (or `css` flipped to false) `show` calls `host.removeAttribute`, so the prebuilt `:where(:root[data-wzl-kit-mode='dark'])` block stops matching. A name present before the first claim should be restored to its original value when the last owner lets go, not deleted.
- evidence: read
- severity: low
- size: function
- cause: no record of the pre-claim attribute value
- confidence: likely

## Files read
packages/prefs/src/KitSettingsFromPrefs.tsx
packages/prefs/src/aliasTargets.ts
packages/prefs/src/autoReset.ts
packages/prefs/src/blend.ts
packages/prefs/src/conditionCheck.ts
packages/prefs/src/css.ts
packages/prefs/src/defaultsSource.ts
packages/prefs/src/edit.entry.ts
packages/prefs/src/heading.ts
packages/prefs/src/hooks.ts
packages/prefs/src/hostAttributes.ts
packages/prefs/src/index.ts
packages/prefs/src/kinds.ts
packages/prefs/src/kitCss.ts
packages/prefs/src/merge.ts
packages/prefs/src/migrate.ts

<!-- done: 3 findings, files read: 16 -->
