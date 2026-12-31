---
packages: [icons, icons-plugin]
---

# 11.4 Icons

An icon in weasel is named, not imported. Code names a glyph by a qualified name, `namespace:name`
(`core:undo`, `ui:close`), and the glyph itself comes from an icon table registered at run time. Each
package that draws glyphs publishes one table under its own namespace. `@weasel-js/icons` holds the
names, the icon specs, the registry, and the plain shape glyphs. `@weasel-js/icons-plugin` is a build
plugin that rewrites each name to a literal and ships only the glyphs a build names.

| Import | Needs | Carries |
|---|---|---|
| `@weasel-js/icons` | `@weasel-js/registry` only. No React, no DOM. | `IconRef` and the name functions, `IconSpec` and the mark layers, the table types, and `createIconRegistry`. |
| `@weasel-js/icons/shapes` | Nothing more. | `icons`: the `shape` namespace's table (polygons, round shapes, stars), for an app that registers tables by hand. |
| `@weasel-js/icons/react` | React, an optional peer (`>=18`). | `IconRegistryProvider`, `IconRegistryScope`, `IconRegistryProviderIfRoot`, `useIconRegistry`, `useIconGlyph`, and `useIconVariant`. |
| `@weasel-js/icons-plugin` | Node at build time. Installs `oxc-parser`, `unplugin`, `magic-string`, and `yaml`; `vite` (`^8.0.0`) is an optional peer. | `weaselIcons`, `WeaselIconsOptions`, `VariantFilter`, and `collectIconRefs`. |
| `@weasel-js/icons-plugin/virtual` | Types only. | Declarations for `virtual:weasel-icons` and `virtual:weasel-icons/*`. |

`@weasel-js/icons` is tier `base`: core depends on it, so it depends on no other weasel package but
the registry. Only its `./react` entry imports React. `@weasel-js/icons-plugin` is tier `other`; it
runs in Node inside a bundler, and an app never imports it at run time. It reads the parser from its
own dependencies so that `@weasel-js/icons`, which every kit package depends on, installs none.

Each package that draws glyphs also exports its table at `@weasel-js/<package>/icons` (core, editing,
ui, path-tools, rig, kernel3d, paint-kinds, diagram, and replay), and declares the built copy in
its `package.json` as `"weaselIcons": { "table": "./dist/icons.table.json" }`. `@weasel-js/icons`
declares the same field for the shapes.

Neighbors: the keyed store the registry is built on is [§2.3](../02-foundations/03-registries.md);
`<Icon>`, which draws a glyph from the registry in scope, is part of the UI kit,
[§11.1](01-the-ui-kit.md); the tokens a glyph's color comes from are [§11.3](03-themes.md); every
kit table at once, `kitIcons`, is [§11.7](07-components-bound-to-a-scene.md);
shipping a feature with its icons is [§15.2](../15-extending/02-shipping-a-feature.md).

## Namespaced names

A qualified name is two non-empty halves joined by one colon, neither holding a colon or white
space. Everything here tests that one shape; a string that fails it is not an icon name.

| Export | Signature | Answers |
|---|---|---|
| `IconRef` | `string & { readonly [brand]: 'IconRef' }` | A qualified name that came from a package's `icon()` or from `toIconRef`. Every field that takes an icon takes an `IconRef` (or an `IconSpec`), so a bare string literal fails the typecheck there. |
| `IconName` | `interface` | Every qualified name as a key (`'shape:diamond': true`). Each package's generated `icons.gen.ts` adds its names by declaration merging. |
| `QualifiedIconName` | `Extract<keyof IconName, string>` | A name some loaded package declares. |
| `ShapeIconNames` | `interface` | The `shape` namespace's keys, which `IconName` extends. |
| `scopedIcon<Own>(namespace)` | `(name: Own | QualifiedIconName) => IconRef` | Builds a package's `icon()`. A bare name resolves in `namespace` only; any other namespace is written qualified. |
| `qualify(namespace, name)` | `string` | `name` unchanged when it is already qualified, else `namespace:name`. Throws a `TypeError` when neither reads as qualified. |
| `splitIconRef(ref)` | `{ namespace, name } | undefined` | The two halves, or `undefined` for anything not qualified. |
| `toIconRef(value)` | `IconRef | undefined` | A string read at run time, such as a schema loaded from JSON, as a ref when it is qualified; `undefined` otherwise, and for `undefined`. |

A bare name means the calling package's own namespace and nothing else; there is no search. Since a
package can only name what its `IconName` keys allow, it can write another namespace's names only
when it depends on that package. Core cannot name a ui glyph, so every glyph core names is drawn in
core.

A package never writes `scopedIcon` itself. `npm run gen:icons` (`packages/icons/scripts/gen-icons.mjs`)
reads each root's `icons/index.mjs` and writes its `src/icons.gen.ts`:

| Generated export | What it is |
|---|---|
| `<Ns>IconName` | The union of the package's bare names, `Ns` being its namespace in Pascal case (`ShapeIconName`). |
| `icon` | `scopedIcon<<Ns>IconName>('<namespace>')`: the package's own `icon()`. |
| `ICON_GROUPS` | `readonly { label, names }[]`: the glyphs in the families they were drawn in, in gallery order. |
| `MARK_GROUP` | The label of the group holding the marks. Only in a package whose `index.mjs` names a mark group. |

A root whose `index.mjs` declares a namespace and owner and no groups draws nothing; its
`icons.gen.ts` holds only `icon = scopedIcon<never>('<namespace>')`, so every name it writes is
qualified. An app outside this repo writes that file by hand to name icons the build plugin can see.

### One owner per namespace

A table names its namespace and its `owner`, the publishing package. Two tables with the same
namespace and owner merge (a package's source table and its built one, say); a table from a
different owner is refused, by the registry with `IconNamespaceClaimedError` and by the build plugin
with a build error. Replacing one glyph is explicit, through the registry's `override`. `gen:icons`
fails on a namespace two roots declare, and on one name drawn twice, differently, in one namespace.

## Specs with marks

An icon that says what a press does to something (add a pref, remove a stop, lock a guide) is two
glyphs: the subject, the thing acted on, and the mark, set in the subject's lower-right corner. They
are composed when drawn, never drawn as one glyph.

| Export | Shape | Notes |
|---|---|---|
| `IconSpec` | `IconRef | IconComposite` | What every field naming an icon in data takes: an action's `icon`, a tool's `presentation.icon`, a pref's. |
| `IconComposite` | `{ readonly name: IconRef; readonly mark?: IconRef }` | `mark` is a `ui:mark*` glyph (`ui:markAdd`, `ui:markLock`). |
| `iconParts(spec)` | `IconComposite | undefined` | A bare ref as `{ name }`; `undefined` for `undefined`. |
| `iconSpecRefs(spec)` | `IconRef[]` | Every ref the spec names, subject first; `[]` for `undefined`. |
| `toIconSpec(value)` | `IconSpec | undefined` | A value read at run time: a qualified string, or `{ name, mark? }`. A `null` mark reads as none. Anything else, a part that is not qualified included, reads as `undefined`. |

Code that needs a spec's refs reads them with `iconSpecRefs` or `iconParts`, never with
`typeof spec === 'string'`. JSON writes the pair as `{ "name": "core:tune", "mark": "ui:markAdd" }`.

### Mark geometry

Every renderer sets a mark the same way, from `markLayers` (`@weasel-js/icons/mark`, kept off the package root so the
registry an engine loads does not pull in the stroke geometry that cuts a mark): draw the subject, erase `cut` from it,
then draw `mark`, both placed in `box`. `<Icon>` erases with an SVG mask; hud's canvas menus with a
`destination-out` group.

| Export | Value or shape |
|---|---|
| `ICON_FRAME` | `20`: the side of the square every glyph is drawn on. |
| `ICON_STROKE` | `1.5`: the stroke width on that frame. |
| `IconBox` | `{ x, y, size }`: a square on the frame a second glyph is drawn into. |
| `ICON_SLOTS` | `{ mark: { x: 10.5, y: 10.5, size: 10 } }`. The mark's center lands on a pixel center at 20px, and within a tenth of one at 16px. |
| `GlyphLayer` | `{ attrs, body }`: the attributes of one `<g>` and what it holds. |
| `MarkLayers` | `{ box, mark, cut }`, each layer on the mark's own 20×20 frame. |
| `markLayers(markBody, box = ICON_SLOTS.mark)` | `MarkLayers`, from `@weasel-js/icons/mark`. |
| `glyphNodes(body)` | `GlyphChild[]`, from `@weasel-js/icons/mark`: a glyph's markup resolved to the parts that draw, each with its outline, paint, transform, and opacity, for a renderer that is not SVG. hud's `glyphCommands` draws from it. |
| `layerMarkup(layer)` | `` `<g ${attrs}>${body}</g>` ``. |

`mark` strokes the mark at `ICON_STROKE / k`, where `k = box.size / ICON_FRAME`, so once scaled into
the box it has the subject's weight. `cut` is the mark's silhouette, filled and stroked in
`currentColor` at `(ICON_STROKE + 3) / k`: a band of 1.5 on the frame cleared on every side. Building
the silhouette drops `fill-rule="evenodd"` and `fill="none"`, so a hole in the mark closes up, and
gives a part drawn with `stroke="none"` a stroke as wide as the band alone.

So the subject is drawn whole: no plus, check, or badge drawn into it, and no notch to make room for
one, since the cut is computed from whichever mark sits on it. A mark sets no `stroke-width`, because
the slot rescales it; `gen:icons` throws on one that does.

## The registry

`createIconRegistry(initial?)` resolves refs to glyphs across registered tables and overrides, and
reports who owns each namespace. It is built on a reflectable store ([§2.3](../02-foundations/03-registries.md))
named `'icons'`, with `holdPlace` set, so a provider whose `icons` change identity can release and
re-add the same tables in one tick and their glyphs keep their place.

### Tables

| Type | Shape |
|---|---|
| `IconGlyph` | `{ readonly body: string; readonly fill?: string; readonly group: string; readonly tags: readonly string[] }`. `body` is SVG markup on a 20×20 viewBox, stroked in `currentColor`; `fill` is the enclosed region `<Icon filled>` shades. |
| `IconTable` | `{ readonly namespace: string; readonly owner: string; readonly icons: Readonly<Record<string, IconGlyph>> }`: every glyph one publisher ships under one namespace. |
| `IconVariantModule` | `{ readonly default: readonly IconTable[] }`: what a variant's dynamic import resolves to. |
| `IconVariantLoader` | `() => Promise<IconVariantModule>`. |

A package's table is generated as `src/icons.table.json` and wrapped by `src/icons.table.ts`, whose
`icons` export is what `@weasel-js/<package>/icons` serves. A table module of a package other than
`@weasel-js/icons` also imports its `icons.gen`, so importing the table alone brings its names into
`IconName`.

### `IconRegistry`

| Member | Behavior |
|---|---|
| `get(ref)` | The live glyph, or `undefined`. |
| `add(tables)` | Registers one table or an array. Returns a release that removes only those tables' glyphs and claims; calling it twice does nothing. An empty array registers nothing. |
| `override(ref, glyph, source = 'override')` | Puts `glyph` over every table's glyph for `ref`, including tables that arrive later. Returns its release. |
| `owner(namespace)` | The owner while any live table claims the namespace; `undefined` otherwise. |
| `entries()` | `readonly IconEntry[]`, frozen, in registration order. The same array until the registry changes, so it is safe to read through `useSyncExternalStore`. |
| `provideVariants(loaders, options?)` | Adds variant loaders by name. With `{ replace: true }` it also drops every variant `loaders` does not name, releasing the tables that variant loaded. |
| `loadVariant(name)` | Runs the named loader and adds its tables. Resolves at once when there is no loader or the variant is already loaded; a second call while one runs joins it. |
| `variantState(name)` | An `IconVariantState`. |
| `subscribe(listener)` | Called after every change. Returns the unsubscribe. |
| `getVersion()` | Advances on every change. |
| `reflection` | The registry's `Reflection<IconGlyph>`: every ref and the registrations behind its glyph, each source being the table's owner or the override's `source`. |

`add` validates before it writes. A table needs a string `namespace` and `owner` and an object of
icons, every `namespace:name` must be qualified, and every glyph needs a string `body` and `group`
and an array of string `tags` (`fill`, when present, a string); otherwise it throws a `TypeError`.
It then checks every namespace claim, those within the batch included, and throws
`IconNamespaceClaimedError` (fields `namespace`, `owner`, `claimant`) when one belongs to another
owner. A refused batch registers nothing. One `add` and its release each notify once, since a claim
changes `owner` even when no glyph moves.

Within a namespace, a later table's glyph sits over an earlier one's for the same name, and
releasing the later one uncovers the earlier. An override sits at a higher rank than every table, so
it stays live over a table added after it. `override` validates the ref and the glyph the same way
`add` does.

| `IconEntry` field | Meaning |
|---|---|
| `ref` | The qualified name, as an `IconRef`. |
| `glyph` | The live glyph. |
| `owner` | The namespace's owner, as `owner()` answers it. An override whose namespace no table claims reports its `source`. |
| `overridden` | True when the live glyph is an override sitting over a table's glyph. |

### Lazy variants

A variant is a named set of extra tables loaded on demand, such as every glyph for an icon picker.

| `IconVariantState` | Meaning |
|---|---|
| `'unknown'` | No loader has been provided for the name. |
| `'idle'` | A loader, not yet run. |
| `'loading'` | In flight. |
| `'loaded'` | Its tables are added. |
| `'failed'` | The loader rejected. Logged with `console.error` in development; a later `loadVariant` retries. |

A variant loads at most once at a time. Providing a new loader for a failed variant makes it `idle`
again. A loader provided while another runs is kept for no run unless the running one fails, which
leaves the variant `idle` for it. Each state change notifies subscribers, and the variant is out of
flight before the notice, so a listener retrying a failure starts a fresh load.

## The registry in React { .react }

From `@weasel-js/icons/react`.

| Export | Registry it provides |
|---|---|
| `IconRegistryProvider` | A registry of its own, for everything below it. Props `IconRegistryProviderProps`. |
| `IconRegistryScope` | Joins the registry in scope, or holds one of its own when given `icons` or `variants` or when none is in scope. Its tree is the same element either way, so switching never remounts the children. Taking over from a parent, it keeps serving the parent's glyphs until its own tables are in. |
| `IconRegistryProviderIfRoot` | An empty registry, only when none is already in scope. |

| `IconRegistryProviderProps` | Type | Default | Meaning |
|---|---|---|---|
| `icons` | `IconTable | readonly IconTable[]` | none | Tables to register: `virtual:weasel-icons`'s default export, or tables imported by hand. A new value releases the tables the last one registered and registers its own. |
| `variants` | `Readonly<Record<string, IconVariantLoader>>` | none | Loaders by name: `{ all: () => import('virtual:weasel-icons/all') }`. A new value replaces the last (`provideVariants` with `replace`), and a variant it no longer names drops its tables. |
| `children` | `ReactNode` | required | |

Keep `icons` and `variants` stable, as module constants. A new `icons` array, even with the same
tables, re-registers them; a loader of a new identity reopens a failed variant. The first tables are
registered while the registry is created, so the first render can draw them.

| Hook | Returns |
|---|---|
| `useIconRegistry()` | The registry in scope, or `null` outside every provider. |
| `useIconGlyph(ref)` | The glyph `ref` names in the registry in scope, re-read when the registry changes; `undefined` for an `undefined` ref, a missing glyph, or no registry. |
| `useIconVariant(name)` | `{ entries, state }`: every registered icon once `name` has loaded, and its `IconVariantState`. Asks for the variant on mount, and again when its loader arrives later. A failure is retried by the next mount, never by a render loop. A name with no loader lists what is registered, in state `'unknown'`. |

Both hooks render on the server from the registry as it stands, as the client's first render does.

Core mounts these for you: `<WeaselProvider icons iconVariants>` wraps its stack in an
`IconRegistryScope` (its `isolate` leaves the icon registry alone), and `<SceneCanvas>` mounts
`IconRegistryProviderIfRoot`. An app mounts `IconRegistryProvider` at its root rather than a root
`WeaselProvider`, which would put every canvas under one active-tool and pointer scope.

## Shipping only what a build names

`weaselIcons` is one unplugin instance, used as `weaselIcons.vite(options)`, `.rollup(…)`,
`.rolldown(…)`, or `.esbuild(…)`.

| `WeaselIconsOptions` | Type | Default | Meaning |
|---|---|---|---|
| `mode` | `'library' | 'app'` | required | `library` only rewrites `icon()` calls. `app` also emits `virtual:weasel-icons` and its variants. Any other value throws. |
| `variants` | `Record<string, VariantFilter>` | `{}` | App mode only. Extra variants, each loadable as `virtual:weasel-icons/<name>`. A name may not be `'all'` or empty (throws at creation), nor a namespace in the build (fails the build). The options are a union on `mode`: library mode emits no virtual module, so `variants` there is a type error, and throws at creation for an untyped caller. |

| | `mode: 'library'` | `mode: 'app'` |
|---|---|---|
| Rewrites `icon()` | Yes | Yes |
| Emits `virtual:weasel-icons` | No | Yes |
| Bundlers | vite, rollup, rolldown, esbuild | vite, rollup, rolldown |

Any other bundler throws when the plugin is created; esbuild is refused in app mode because it has no
hook to fill the virtual modules once every module is seen. Under vite, rollup, and rolldown a second
pass, `weasel-icons:compiled`, runs after other plugins on modules they compile to JS (a single-file
component, say), so those are read too.

### Rewriting `icon()`

The plugin transforms every `.js`, `.ts`, `.jsx`, `.tsx` module and their `m` and `c` forms. In each,
a call to `icon` imported by name from a module whose specifier's last segment is `icons.gen` (with
or without an extension, and behind an alias mark such as `#` or `~` or not; `menu-icons.gen` is not one) becomes an annotated, qualified literal: `icon('undo')` becomes `/* @icon */ 'core:undo'`.
The namespace is read from that module's `scopedIcon(…)` call, however a compiler spelled it or under
whatever name it was imported or destructured from `require`, else
from the `icons.table.json` beside it. The bundler resolves each specifier, a relative one and a path
alias alike, so the namespace is that of the module it loads. A relative or absolute specifier the
bundler leaves unresolved, and any under esbuild, is looked for on disk (a `.js` specifier finds its
`.ts` source); a bare one under esbuild is not followed. An import of types alone is passed over. A
module that does not parse is left alone, with a warning. A `.js` module, or one compiled from another
kind of file, may hold JSX, and esbuild's `loader` option decides how a module is read there.

| Written as | Result |
|---|---|
| `icon('x')`, `` icon(`x`) `` with no substitution | Rewritten, through parentheses or a type assertion on either side of the call (`icon('x' as const)`). A call that is a whole statement becomes `void` and the literal, so it cannot be read as a directive. |
| `icon(name)` with a computed name | Left as a call; the build warns with a count. The glyph resolves only from a loaded variant. |
| `icon` used other than as a direct call (`names.map(icon)`) | Not rewritten; the build warns. |
| A namespace import, a default import, a dynamic `import()`, `require` (`import x = require(…)` included), or a re-export of `icon` from an `icons.gen` module | Not followed; the build warns, whether or not the module resolves. |
| A parameter or local named `icon` shadowing the import | Left alone. |
| A name in data, such as a JSON prefs schema | Never collected; the glyph needs a loaded variant. |

`collectIconRefs(code, id = 'module.js')` returns every string literal in a module led by an `@icon`
block comment. A module that does not parse falls back to a plain text scan, which can over-count but
never drops one.

### Library mode

`dist` ships the annotated literals and no `icon()` call, so an app build can collect them from
`node_modules`. Comments are fragile in a bundle, so library mode guards them:

- rolldown drops plain comments, so the plugin records each module's refs and annotates every bare
  literal of one again in a `renderChunk` ordered `post`, in whichever chunk the literal lands.
- At `generateBundle` the build fails when a chunk still holds a recorded ref with no annotation, as
  rolldown's output minify leaves it.
- Under esbuild, a build that minifies whitespace fails at start.
- An `iife` output, esbuild's default for a browser bundle included, is exempt from the two failures above: it is a
  finished script nothing bundles again.

### App mode

The plugin collects every `@icon` literal in every module the build transforms, `node_modules`
included. It reads the table beside each `icons.gen` module a transform meets, and the table each
package declares in its `weaselIcons.table` field (or, with the field and no built table, the source
tables in that package, including its root and excluding nested packages, `node_modules`, `dist`, and dot directories). A package's declared table of a namespace that one of its own source tables
in play holds is dropped, since it can be a stale build; any other declared table, another copy of the
same package included, is merged beneath the source tables, filling the glyphs they lack (of two
declared copies, the one beside the later module id wins). At the end of the build it settles, in module-id order, and fails on:

- a namespace two owners claim;
- a table whose namespace is `all`, empty, or a custom variant's name;
- a ref that is not `namespace:name`, a namespace no table provides, or a name missing from its
  namespace's table, each naming the module that wrote it.

A watch build watches every table file and `package.json` it read, so a regenerated table reruns it, a build that
failed on a missing glyph included. It also watches for the table a package declares and has not built yet,
and for the table beside an `icons.gen` module that is not generated yet, through the nearest directory there is in
that package (or the module's own directory, outside any package), so until then any change in that directory reruns it. A build that writes its
output into that directory would start itself again, so there the directory is not watched. A module is transformed again when the namespace its `icons.gen` module declares changes.

| Import | Holds |
|---|---|
| `virtual:weasel-icons` | The glyphs the build names. |
| `virtual:weasel-icons/all` | Every table found. |
| `virtual:weasel-icons/<namespace>` | That namespace's table, whole. |
| `virtual:weasel-icons/<variant>` | A custom variant's glyphs. Any other name fails the build. |

Each default export is a `readonly IconTable[]`, and each variant is its own chunk, loaded only when
something imports it. The types come from
`/// <reference types="@weasel-js/icons-plugin/virtual" />`.

| `VariantFilter` field | Type | Narrows to |
|---|---|---|
| `namespaces` | `string[]` | Glyphs in one of these namespaces. |
| `groups` | `string[]` | Glyphs filed under one of these groups. |
| `tags` | `string[]` | Glyphs carrying at least one of these tags. |

Each field given narrows; an omitted field admits everything. A table left empty is dropped.

### The dev server and vitest

Under `vite serve`, `virtual:weasel-icons` holds every table the plugin can reach rather than the
named ones: vite pre-bundles `node_modules` with esbuild, which never runs the plugin, so the kit's
refs are invisible there. Reachable means the app's own source tables (beside an `icons.gen` outside
`node_modules` and `dist`), each package in a `node_modules` at the app's root or above it, every
package those depend on, resolved as node resolves it however deep it is installed (pnpm hoists none),
and the source tables of the nearest workspace root's packages (its `workspaces` field, else its
`pnpm-workspace.yaml`). A package linked from outside every `node_modules` is read from source; pnpm's
links into its store are installed packages. The walk, and each dependency's resolution, stops at
that workspace root, or at a directory holding `.git`, whichever comes first, since a git worktree
nests inside its main checkout. A directory that will not list is skipped with a warning.

A table a transform meets later, or one regenerated while the server runs, invalidates every loaded
variant and reloads the page. That covers the table a package declares in `weaselIcons.table`, built or
not when the server starts, in every package the server's watcher does not ignore (it ignores
`node_modules`, though not a package linked into one). Where two copies of a table hold a glyph, one
beside an `icons.gen` module the app loads wins, then the one nearest the app, whichever was regenerated
last. A glyph a regenerated table drops stays until the server restarts. A
table or `package.json` that will not read, as one caught mid-rewrite, is skipped with a warning.

## Drawing a glyph

A glyph is drawn in an `icons/*.mjs` file of the package that owns it, as an SVG body on a 20×20
viewBox stroked in `currentColor`, and listed in that package's `icons/index.mjs` as
`[label, set, { tags }?]`. Group order is gallery order. Shared geometry helpers live in
`packages/icons/scripts/lib/base.mjs`. The full rules, with their reasons, are under "Drawing rules"
in `docs/icons.md`; each below can be checked against a finished glyph.

| Rule | Check |
|---|---|
| Proof large, then small | Inspected at 240 to 320 px before anyone looks at it small; then rasterized at the size chrome draws it (16 px), magnified nearest-neighbor, at 1× and at 2× separately. |
| Computed termini | An arrowhead's vertex is the computed end of the stroke it caps (an arc `A … dx dy` ends at `(x+dx, y+dy)`); a handle meeting a circle meets it at a solved point. |
| Arrowheads on straight runs | A head sits on a straight run at least as long as its barbs trail back, pointing along an axis or a diagonal, with shaft showing behind it. A diagonal head uses `chevron`'s spread of 45; a straight arrow at 16 px puts shaft and tip on `px(k)` pixel centers with a `GRID_HEAD` head. With no room for a run, the head hangs on the curve (`chevronOn`), down to a bend radius of about 1.2 head lengths. |
| Crossings cut by the front stroke | A stroke passing behind another ends along the front stroke's outline slid by a fixed gap, measured along the stroke being cut, never with a square cap or a round cap stopped short. |
| Path order is z-order | `gen:icons` emits paths in source order; reordering them changes overlap. |
| Extents from the ink box | Stroke spread counts: paths spanning 2 to 18 at stroke 1.5 ink from 1.25 to 18.75. Solve for the ink box wanted. |
| No fused strokes | Two strokes closer than about 2.07× the stroke width fuse; such limits are encoded as guards that throw. A tight pinch is opened, never fixed by thinning strokes. |
| Corners and caps | Rounding trims an outline back from the vertex, and a round cap projects half a stroke past its endpoint; endpoints are placed for the drawn shape, not the mathematical one. |
| Color hooks | Never `var()` in a presentation attribute; `style="stroke: var(--x, …)"` with a fallback from `currentColor`. A secondary tone is an opaque color, never partial alpha. |
| No ids | A body declares no `clipPath` or `mask` id; a hole within one shape is one path with `fill-rule="evenodd"`. |
| Small bodies | Sampled curves are fit to a few Béziers before landing. |
| Judged in its row | A glyph's optical weight is checked against its neighbors in its batch. |
| Marks | A `ui:mark*` glyph is one gesture filling its frame, read at half size, with no `stroke-width`. |

## Read from

`packages/icons/package.json`, `README.md`, `icons/index.mjs`, `scripts/gen-icons.mjs` (its head),
`scripts/lib/modules.mjs`, `scripts/lib/emit.mjs` (`checkMark`), `scripts/lib/base.mjs` (its head);
in `packages/icons/src/`, `index.ts`, `names.ts`, `spec.ts`, `mark.ts`, `shapes.ts`, `table.ts`,
`icons.table.ts`, `icons.gen.ts` and `icons.table.json` (their heads), `registry.ts`, `variants.ts`,
`react.ts`, `react/IconRegistryProvider.tsx`, `react/useIconGlyph.ts`, and `react/useIconVariant.ts`;
`packages/icons-plugin/package.json`, `README.md`, `virtual.d.ts`, and in its `src/`, `index.ts`,
`bundlers.ts`, `virtual.ts`, `collect.ts`, `walk.ts`, `parse.ts`, `rewrite.ts`, `annotate.ts`,
`catalog.ts`, `tables.ts`, `dev.ts`, `gens.ts`, `literal.ts`, `loaders.ts`, and `scope.ts` (its head); `packages/registry/src/extensions/reflectable.ts`
(the push and store options); `packages/core/src/WeaselProvider.tsx`;
`packages/core/src/canvas/SceneCanvas/SceneCanvas/CanvasKitProviders.tsx`; and `docs/icons.md` (2026-12-13).

Not yet covered here, and still to be read from the source: how `<Icon>` draws a glyph, its
`filled` and `mark` props, and what a missing name draws (§11.1); hud's `destination-out` mark
layers; the namespace list and each package's `icons/index.mjs`; `gen-icons.mjs`'s `rename` and
`markGroup` options in full; and the guards `docs/icons.md` lists (`iconCoverage.test.tsx`,
`smoke-consumer-icons.mjs`, and the rest).
