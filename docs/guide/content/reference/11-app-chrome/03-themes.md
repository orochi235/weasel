---
packages: [theme]
---

# 11.3 Themes

`@weasel-js/theme` holds weasel's design tokens and the themes that set them. A token is a named value, a color,
length, font stack, or shadow, that kit CSS reads as a `--wzl-*` custom property. A theme is a set of tokens that
varies along axes such as mode and density. The package declares the built-in theme as CSS, publishes the same
values as TypeScript records, applies other themes to a subtree at run time, and resolves a theme to plain values
for a canvas or WebGL surface, which has no cascade to read.

| Import | Needs | Carries |
|---|---|---|
| `@weasel-js/theme` | Nothing beyond its dependencies. `applyTheme` and `httpThemeApi` need a DOM. | Tokens as records, `defineTheme`, `resolveTheme`, `applyTheme`, `blendTheme`, the appearance vocabulary, color lists, and the canvas helpers. |
| `@weasel-js/theme/react` | React, an optional peer (`>=18`). | `ThemeProvider` and its hooks, and the color-mode hooks. |
| `@weasel-js/theme/engine` | Nothing more. | `derive`, `bake`, ramps, scales, the palette generator, the emitters, `toDtcg`, and the theme store client. |
| `@weasel-js/theme/prefs` | `@weasel-js/prefs` (a dependency, loaded only here). | A theme as a prefs schema, and a store back as a theme. |
| `@weasel-js/theme/themes/win9x`, `.../themes/platinum` | Nothing more. | The desktop themes. |
| `tokens.css` | | The built-in theme's tokens. Required: component styles read them. |
| `fonts.css`, `faces.css` | | The bundled faces, with and without `:root`'s font. Optional. |
| `numeric.module.css`, `highlight.module.css`, `capText.module.css`, `inherited.module.css`, `sizer.module.css` | | CSS modules a component composes. |

The package does not depend on `@weasel-js/core`. Only the `./react` entry imports React; the root, the engine,
the prefs entry, and the desktop themes load without it. The tier is `other`.

Neighbors: how a `ColorSource` names a color in paint is [§2.2](../02-foundations/02-paint-and-stroke.md); the
React hooks the kit shares, `useSystemColorScheme` among them, are
[§2.7](../02-foundations/07-shared-react-pieces.md); the UI kit, whose `stance`, `grade`, `emphasis`, and `tint`
props read this vocabulary, is [§11.1](01-the-ui-kit.md); icons are
[§11.4](04-icons.md); prefs schemas and stores are
[§12.1](../12-settings/01-schemas.md) and [§12.2](../12-settings/02-stores.md), and one
schema driving every surface is [§12.4](../12-settings/04-one-schema-every-surface.md).

## Tokens

A token's name in a definition is bare (`fg-muted`); in CSS it is the custom property `--wzl-fg-muted`. A reference
in a pin's value is written `{fg-muted}`; a semantic rule's `ref` names the token bare. A token name is letters,
digits, `-`, and `_`, and never `__proto__`.

The built-in theme is authored in `packages/theme/themes/weasel.json`, and `npm run gen:tokens -w @weasel-js/theme`
writes `src/generated/` from it: `tokens.css`, `themes.ts`, and `manifest.ts`, never edited by hand.

| Export | Shape |
|---|---|
| `TokenName` | The union of every `--wzl-*` name the built-in themes declare. |
| `THEMES` | Theme name → `GeneratedTheme`: `{ name, axes, selections }`, where `selections` maps a selection key (`'mode=dark,density=compact'`, axes in declaration order) to every token's final CSS value. For listing or previewing themes without resolving. |
| `THEME_SOURCES` | Theme name → its `ThemeDefinition` as authored. |
| `BAKED_THEMES` | Theme name → its `BakedTheme`, every rule run and references intact. `weaselTheme` is built from it, so the root entry bundles no generator. |
| `TOKEN_MANIFEST` | `TokenManifestEntry[]`: every token of the default theme at its default selection, then every override hook. For tooling that lists tokens, not for resolving them. |

| `TokenManifestEntry` field | Meaning |
|---|---|
| `name` | `--wzl-` and all. |
| `type` | Its DTCG type: `color`, `dimension`, `shadow`, and so on. |
| `group` | `tokenGroupOf` its name: the first word, with `danger`, `warning`, `success`, and `info` merged into `status`. |
| `defaultValue` | Its value in the default theme and selection; for a hook, the fallback kit CSS reads it with. |
| `description` | As authored, or `''`. |
| `hook` | True for an override hook (see [Override hooks](#override-hooks)). |

`tokens.css` declares the default theme's values on `:root`, then one block per axis value
(`[data-wzl-mode='light']`, `[data-wzl-density='roomy']`) and one per theme scoped to `[data-wzl-theme]`. Its
selectors reach specificity (0,2,0) at most.

`--wzl-fg-muted` and `--wzl-fg-subtle` are not fixed colors: each is `currentColor` at a lower alpha, so muted text
on an accent fill steps down from the text beside it. `--wzl-fg-on-accent` is the text color on an accent fill;
`--wzl-accent-fg` is the accent used as text, and is invisible on an accent fill.

## Axes

An axis is one dimension a theme varies along. The built-in theme has two: `mode` (`dark`, the default, and
`light`) and `density` (`compact`, `comfortable`, the default, and `roomy`). A theme may declare more, and each
becomes a `data-wzl-<axis>` attribute.

| Type | Shape |
|---|---|
| `AxisDef` | `{ default, values }`. `default` must name one of `values`. |
| `AxisValue` | `{ scheme? }`: `'dark'` or `'light'`, written as `color-scheme` in that value's blocks. Only one axis of a theme may carry a scheme. |
| `AxisDefs` | Axis name → `AxisDef`. Key order is declaration order, which selectors and selection keys follow. |
| `AxisChoice` | A partial selection, `{ mode: 'light' }`. |
| `ByAxis<T>` | `{ by: 'mode', dark: …, light: … }`: a value per axis value, nestable. |
| `Varying<T>` | `T` or `ByAxis<T>`. |

| Function | Returns |
|---|---|
| `fullAxisChoice(axes, selection?)` | Every axis given a value: the selection's where it names a known value, otherwise the default. |
| `enumerateAxisChoices(axes)` | Every full combination of values, the first axis varying slowest. |
| `axisChoiceKey(axes, selection)` | `mode=dark,density=compact`, the selection filled out first, with `\`, `,`, and `=` in a value escaped. |
| `isByAxis(v)` | Whether `v` is a `ByAxis` value. |
| `themeAxes(theme)` | Every axis the theme's `extends` chain declares; an axis declared twice keeps both sets of values, the descendant's default winning. |
| `declaredAxisChoice(theme, selection)` | `selection` less any axis the theme does not declare, for a caller holding one selection across several themes. |

- **Each attribute cascades on its own.** An element can stamp one axis and inherit the rest; a theme holds until
  an inner element stamps another `data-wzl-theme`.
- **`theme` and `variant` cannot name an axis**: `applyTheme` writes those attributes itself. Nor can `__proto__`,
  or a name outside letters, digits, `-`, and `_`. `by` cannot name an axis value.
- **A theme reads an axis value it never declared as its own default.** When a descendant adds a value, the
  ancestors in its chain resolve at their defaults there, as the stylesheet's cascade would show them.
- **Only `[data-wzl-mode]` switches the mode.** An attribute named anything else is inert.

`ColorMode` is `'light' | 'dark'`; `ColorModePreference` adds `'auto'`, follow the OS. `isColorModePreference(v)`
checks a value read back from storage. The hooks that resolve a preference are under
[ThemeProvider](#themeprovider-and-its-hooks).

## Defining a theme

A `Theme` is ready to resolve: `{ name, extends, axes, tokens, ramps?, tints? }`, each token plain or varying by
axis, references intact. `extends` is another `Theme` or null. `weaselTheme` is the built-in one.

`defineTheme(input: ThemeInput): Theme` builds one from pins. `ThemeInput` is a `ThemeDefinition` whose `extends` is
a `Theme` rather than a name.

| `ThemeInput` field | Default | Meaning |
|---|---|---|
| `name` | Required | Becomes `data-wzl-theme`. |
| `extends` | `weaselTheme` | The theme it layers over; `null` for none. A partial theme is never incomplete by accident. |
| `axes` | `{}` | Axes it adds or widens. |
| `pins` | `{}` | Token name → `Varying<PinValue>`. A pin replaces the token of its name, or adds one. |
| `components` | `{}` | As `pins`; laid down before them. |
| `tints` | The nearest ancestor's | The colors a `tint` index picks from. |
| `description` | | Text. |

A `PinValue` is a bare `TokenValue` (a string, possibly a `{ref}`, a number, or a list such as a font stack) or a
`PinObject`:

| `PinObject` field | Meaning |
|---|---|
| `value` | The value. |
| `type` | DTCG type; defaults to that of the token it replaces. |
| `description` | Text. |
| `alpha` | Draw the referenced color at this alpha, 0 to 1. |
| `scope` | Axes its pref is scoped by even where its values do not differ along them (see [the prefs entry](#a-theme-as-a-prefs-schema)). |

```ts
const acme = defineTheme({
  name: 'acme',
  pins: {
    'accent-base': '#ff3366',
    surface: { by: 'mode', light: '#fffdf8' },
  },
});
```

- **Pinning a primitive rebases every alias of it.** Pin `accent-base` and `--wzl-accent` and `--wzl-glass-tint`
  follow.
- **A `by` that leaves a value out contributes nothing there**, so the theme it extends supplies it: above, dark
  mode keeps the base's `surface`.
- **`defineTheme` throws** on `extends` given as a string, on any `seeds`, `ramps`, `scales`, or `semantics` (they
  need [`bake`](#the-engine) first), on a bad axis or value name, on an axis default that names no value, on two
  axes carrying a scheme, on an unsafe token name, and on an `alpha` outside 0 to 1.

`resolveTheme(theme, selection = {}): ResolvedTheme` merges the chain at the selection, resolves every alias, and
keys the result by custom property: `Record<TokenName, string>`. A missing or unknown axis value takes the default.
It is pure, needs no DOM, and throws on a reference it cannot resolve.

### Applying a theme

`applyTheme(el, theme, selection = {}, options = {}): () => void` stamps `data-wzl-theme` and one
`data-wzl-<axis>` per axis on `el`, and holds one rule carrying the whole resolved token set in the stylesheet of
the document or shadow root `el` lives in. It returns the release. Outside a DOM it does nothing and returns a
no-op.

| `ApplyThemeOptions` field | Default | Meaning |
|---|---|---|
| `weights` | None | Hold the theme blended along these axes ([`blendTheme`](#blending-between-modes)). |
| `ignoreUnknownAxes` | `false` | Leave unwarned a selection axis the theme does not declare. |

- **An element holds one application.** Applying again replaces what it held, so a page restyling its root never
  releases. The release is for a subtree that goes away: it removes the attributes and lets go of the rule, which
  leaves the sheet once nothing holds it. A release whose element has since been given something else does
  nothing.
- **The rule is a stylesheet rule, never inline properties.** It goes into an adopted stylesheet where the browser
  supports one, else a `<style id="wzl-themes">`. A popout window's document and a shadow root each get their own. An
  element mounted into another root after it was applied has to be applied again there.
- **The rule's selector is (0,3,0) for two axes**: `[data-wzl-theme='x'][data-wzl-mode='dark'][data-wzl-density='comfortable']`.
  A consumer restating tokens at the same specificity loses on source order, since an adopted sheet comes after
  every author sheet. Choose the axis value instead.
- **Two different themes sharing a name** both hold: the second's elements carry `data-wzl-variant`, matched inside
  `:where()` so specificity does not change.
- **A value that would end its declaration or rule** is left out with a warning: a `;` outside every bracket, a
  bracket closing nothing, a string broken by a line break, a bad `url(`, or anything left open at its end (a
  string, a comment, a `url(`, a bracket, a trailing backslash). Anything else CSS reads as one value is kept: a
  closed comment, an unquoted `url(data:…;base64,…)`, a `;` inside a balanced block, and CRLF line breaks.
- **In development it warns**, once each, of a selection axis the theme lacks and of a value its axis lacks, which
  takes the default.

The built-in `tokens.css` and `applyTheme` are two paths: the first splits the default theme per axis, the second
writes one flat rule per theme and selection.

## Reaching the canvas

The kit's own canvas chrome follows the theme with nothing handed to it
([Chrome colors](../05-input/15-affordances-and-chrome.md#chrome-colors)). Document content an app paints from the
theme reads the resolved record, never `getComputedStyle`. These functions are in the root
entry; the provider that publishes the record is in the next section.

| Function | Returns |
|---|---|
| `tokenPx(name, resolved?)` | A px-valued token as a number, from `resolved` when given, else from the built-in theme's default. A bare 0 counts. Throws for a token that is not a plain px length, rather than returning 0. |
| `resolveCurrentColor(value, current)` | `value` with `currentColor` taken as `current` (usually `resolved['--wzl-fg']`). Flattens bare `currentColor`, `rgb(from currentColor r g b / a)`, and `color-mix(in <space>, <either> p%, transparent)`, nested or not; a value without `currentColor` comes back unchanged; throws on any other use. |
| `expandVars(value, tokens)` | `value` with each `var(--name)` or `var(--name, fallback)` replaced from `tokens`, recursively, as a browser would. A fallback also stands in for a token that is itself invalid: one naming a missing token, or part of a loop. Throws when the whole value ends invalid. |
| `parseBoxShadow(value)` | `BoxShadow[]`, topmost first: `{ inset, x, y, blur, spread, color }`, lengths in px or a bare 0; `color` as written, `currentColor` when none is named. `none` gives none. |

A `ColorSource` from `@weasel-js/paint` resolves under a theme against a `ColorSourceContext`: `{ theme, resolved,
tints?, palette? }`. A ref names a palette entry first, then the theme: `{ ref: 'tint', index }` (`TINT_REF`) the
tint list, wrapping; a token by its bare name; a ramp by name with a step index; or a custom property spelled
out. Every context defaults to the built-in theme at its default selection.

| Function | Returns |
|---|---|
| `colorSourceLiteral(source, ctx?)` | The literal, or null for a name nothing answers, a token that is not a color, or a custom property the theme lacks. |
| `colorSourceCss(source, ctx?)` | A CSS color: `var(--wzl-…)` when the source comes down to a theme ref by name alone, so it follows the cascade, else the literal. |
| `tintListCss(index, ctx?)` | The tint at `index`, read from the list itself, so a palette entry named `tint` does not stand in. |

A `ColorList` is several colors read by index, wrapping: an array of CSS strings and `ColorSource`s, `{ ramp }` (a
ramp of the theme, following its mode), `{ generate: { count, gates? } }` (the swatch generator), or a function of
the index. `SerializableColorList` is the forms a definition can hold, all but the function. A theme's tint list
defaults to `{ ramp: 'swatch' }`.

| Function | Returns |
|---|---|
| `colorAt(list, i, ctx?)` | The `i`th color as CSS, wrapping. Throws on an item nothing answers. |
| `colorCssAt(list, i, ctx?)` | As `colorAt`, but a ramp or a theme name answers `var(--wzl-…)`. |
| `colorCount(list, ctx?)` | Colors before the list wraps; `undefined` for a function. |
| `rampSteps(theme, ramp)` | A ramp's step names from the nearest theme declaring it. Throws for a ramp the chain lacks. |
| `themeColorRamp(name, ctx?)` | The ramp as a `ColorRamp` from `@weasel-js/paint`: its steps' colors, evenly spaced and blended in OKLCH, for `colorSampler` or `colorRampCss`. Throws for a ramp the chain lacks. |
| `themeTints(theme)` | The nearest tint list in the chain. |

## ThemeProvider and its hooks { .react }

`<ThemeProvider>` applies a theme to a wrapper `<div>` with `applyTheme` and publishes a `ThemeContextValue`:
`{ theme, selection, resolved, tints, palette }`, `selection` filled out to every axis.

| Prop | Default | Meaning |
|---|---|---|
| `theme` | `weaselTheme` | |
| `selection` | None: each axis at its default | Axis values. `mode: 'auto'` follows the OS, live, unless the theme's mode axis has a value named `auto`. |
| `ignoreUnknownAxes` | `false` | As `applyTheme`'s. |
| `tints` | The theme's | The tint list for this subtree. |
| `palette` | None | Names a `ColorRef` answers before the theme's. |
| `className`, `style` | | On the wrapper, so it can be the layout element too. |

- **The wrapper is a real element.** Pass `className` rather than nesting a div inside it; an extra div between a
  flex parent and its child breaks percentage heights.
- **The record is keyed on the selection's content**, so a fresh selection object each render resolves nothing
  again.
- **`ThemeContext` provided as `null`** hides an outer theme from a subtree's context readers only. CSS below
  still inherits the outer theme's custom properties, so a boundary whose DOM and canvas must agree wraps its
  children in a `<ThemeProvider>` of the theme it wants.

| Hook | Returns |
|---|---|
| `useTheme()` | The context value. Throws outside a provider. |
| `useThemeOptional()` | The context value, or null. |
| `useTints()` | The nearest provider's value, else the built-in theme at its defaults. A `ColorSourceContext`. |
| `useColorCss()` | `(source) => string | undefined`: `colorSourceCss` under `useTints()`. Every component that takes a color writes it through this. |
| `useTintCss()` | `(index) => string | undefined`: `tintListCss` under `useTints()`. |
| `useColorHex()` | `(source) => string | undefined`: the hex value, for a surface drawn without the cascade. |
| `useResolvedColorMode(preference)` | A `ColorMode`. `'auto'` subscribes to the OS and is dark where the OS says nothing. |
| `useColorModePreference(options?)` | `{ preference, setPreference, mode }`. |

| `ColorModePreferenceOptions` field | Default | Meaning |
|---|---|---|
| `storageKey` | None | Where the choice is remembered. Unset, it lasts as long as the component. |
| `storage` | `localStorage` | A `ColorModeStorage`: `getItem` and `setItem`. Missing or throwing storage gives an unremembered choice, not an error. |
| `defaultPreference` | `'auto'` | Before the user chooses. |

## The appearance vocabulary

What a component's appearance props mean. How a component takes them is [§11.1](01-the-ui-kit.md).

| Export | Value |
|---|---|
| `STANCES`, `Stance` | `clarify`, `aside`, `advanced`, `debug`, `preview`, `confirm`, `cancel`: the angle a component comes from, not a class of content. |
| `GRADES`, `Grade` | `info`, `success`, `warn`, `danger`, re-exported from `@weasel-js/registry`. |
| `GRADE_TOKENS` | Grade → the token it paints with: `--wzl-info`, `--wzl-success`, `--wzl-warning`, `--wzl-danger`. |
| `GRADE_SLOTS` | `tint`, `border-color`, `title-color`: the surface slots a grade repaints. |
| `EMPHASES`, `Emphasis` | `high`, `low`; unset is normal. |
| `EMPHASIS_FG` | Emphasis → the text color it hands down as `--wzl-emphasis-fg`: `high` `var(--wzl-accent-fg)`, `low` `var(--wzl-fg-muted)`. |
| `EMPHASIS_SLOTS` | Emphasis → the slots it repaints: `high` the border and title colors, `low` the title color. |
| `STANCE_SLOTS` | `StanceSlot[]`, `{ name, drives }`: `surface`, `border-color`, `border-style`, `border-width`, `radius`, `pad`, `blur`, `tint-mix`, `tint`, `accent`, and the `title-` slots `font`, `weight`, `size`, `case`, `tracking`, `color`, and `inset`. |
| `stanceSlotNames()` | Every `--wzl-stance-<stance>-<slot>` and `--wzl-stance-<stance>-nested-<slot>` name. |

A stance looks the same on every surface that takes one. A surface reads `--wzl-stance-<stance>-<slot>`, a nested
one `-nested-<slot>` before that, then its own base look, so a theme declares only the slots where a stance
differs. A panel's base look is itself slots, `--wzl-panel-<slot>`.

`resolveStanceSlots(tokens, base, { stance?, nested?, stanced? })` is that lookup for a surface drawn without the
cascade: each slot of `base` from the stance's token, then `stanced`, then `base`, with `var()` expanded from
`tokens`. A stance's `tint` falls back to its resolved `surface`, and its `accent` to that tint. It returns a new
record; with no stance, a copy of `base`.

## Override hooks

An override hook is a custom property kit CSS reads with a fallback and no theme declares by default:
`--wzl-swatch-size`, `--wzl-number-field-width`, `--wzl-timeline-label-w`, the `--wzl-titlebar-*` family, and the
rest. Setting one on any container restyles the components below it.

```css
.dense-panel { --wzl-swatch-size: 20px; --wzl-number-field-width: 6ch; }
```

- **They stay out of `tokens.css`.** A `:root` value would outrank the fallback written beside every read.
  `npm run check:token-reads` requires that fallback.
- **A theme can pin one**, which is how a theme changes what a token cannot say. `--wzl-bevel-raised`,
  `--wzl-bevel-sunken`, and `--wzl-bevel-pressed` are the box shadows of a raised face, a well, and a pressed
  button; the `--wzl-button-*` hooks replace a Button's glass with a flat face. A container below still overrides
  the pin. A pin's `var()` is fixed where the theme is applied, so it does not follow a token a container
  overrides further down.
- **The list is in `TOKEN_MANIFEST`**, each hook with `hook: true` and its fallback as `defaultValue`:
  `TOKEN_MANIFEST.filter((t) => t.hook)`. The source declares them by family in `src/hooks/`: frames and bevels,
  controls, and panels, joined as `TOKEN_HOOKS`, which no entry exports.

## Blending between modes

`blendTheme(theme, weights, selection = {}): ResolvedTheme` is the theme partway between values of its axes. It
resolves the theme at every selection the weights give a share to and mixes what each token resolved to.

```ts
blendTheme(acme, { mode: { dark: 0.25, light: 0.75 } });
```

- **`AxisWeights` is axis → value → weight.** A value left out weighs nothing; an infinite weight takes the whole
  axis, shared equally with any other infinite one. An axis the weights leave out stays at `selection`.
- **A color mixes in OKLCH**, premultiplied by alpha. Colors that are all `currentColor` at an alpha mix that
  alpha and go on following the text around them. **A number with one unit** throughout mixes linearly, a bare 0
  taking the others' unit. A `z-` token and anything else is the heaviest selection's, the first on a tie.
- **Resolved values mix, never the rules behind them.** A token that is an alias in one mode and a literal in the
  other blends like any other.
- **`applyTheme(el, theme, selection, { weights })`** holds the blend under the same attributes; calling it with the
  next weights is one frame of a crossfade. Its `color-scheme` is that of the value each axis weighs most.

## A theme as a prefs schema

`@weasel-js/theme/prefs` turns a theme into a `@weasel-js/prefs` schema, and a store over that schema back into a
theme.

| Export | Signature or value |
|---|---|
| `themePrefsSchema(theme = weaselTheme)` | A `PrefGroup`: under `axis`, an `enum` per axis set to its default; then a resettable page per token group, a leaf for every token the theme resolves and every hook. |
| `themeFromPrefs(store, base, name?)` | `defineTheme({ name, extends: base, pins: themePrefsPins(store) })`. `name` defaults to `` `${base.name}-prefs` ``. |
| `themePrefsPins(store)` | The pins the store's values amount to. |
| `themePrefsSelection(store)` | Each axis's value as the store holds it: the selection to apply the theme at. |
| `themePrefsValues(store, base)` | `{ values, scopes }` for a form, each leaf left unset read from the pinned theme rather than `base`. |
| `themePrefsReferences(schema)` | `(css) => ThemePrefsReference | undefined`: where a token's whole CSS is one `var()` with no fallback, `{ property, path? }`, `path` naming the leaf that edits it. |
| `THEME_PREFS_AXIS` | `'axis'`. |
| `themeAxisPath(axis)`, `themeAxisOf(path)`, `themeTokenOf(path)` | `axis.mode` from `mode` and back; the token a leaf edits, bare. |

- **A leaf is at `<group>.<token>`**, the token bare, labeled without its group's prefix and tagged with its full
  name. It is a `color` where every value it resolves to is a color a hex holds, a `number` in the unit its values
  share, and otherwise a `string` of CSS text (a `var()`, a `calc()`, a font stack, a shadow). A token that follows
  one of another kind or unit is a `string` too, so it can show whatever that one is set to.
- **A leaf is scoped by the axes its value differs along**, plus any a pin's `scope` names, so editing `surface` in
  dark changes dark only. Each token starts auto, following the theme, with its default folded along those axes, so
  a store nothing was written to reads the theme as it is.
- **Only a leaf with a value of its own is a pin.** A token left alone keeps its rule, so pinning `accent-base`
  still moves `--wzl-accent`. A hook held at its own fallback is no pin.
- `ThemePrefsSource` is what the bridge reads of a store (`schema`, `get`, `scope`, `isSet`); any `PrefsStore` is
  one. `ThemePrefsValuesSource` adds `values` and `scopes`.

## The engine

`@weasel-js/theme/engine` authors layered theme definitions; the runtime entry never loads it. A `ThemeDefinition`
is the authored form:

| Layer | Shape | Produces |
|---|---|---|
| `seeds` | Name → `Varying<number | string>` | Nothing itself; ramps and scales read `{seeds.name}`. |
| `ramps` | Name → `RampDef` | A color token `<ramp>-<step>` per step. |
| `scales` | Name → `ScaleDef` | A dimension token `<scale>-<step>` per step, in whole px. |
| `semantics` | Name → `Varying<SemanticRule>` | One token per rule. |
| `components` | Name → `Varying<PinValue>` | One token each. |
| `pins` | Name → `Varying<PinValue>` | Replaces the token of its name, or adds one. |

It also carries `name`, `extends` (another definition's name, or null), `description`, `axes`, and `tints`.
Naming one token twice among ramps, scales, semantics, and components is an issue.

| Ramp | Fields |
|---|---|
| `LightnessRampDef` (`kind: 'lightness'`) | `steps`; `lightness`, the first and last step's OKLCH lightness; `curve` 0 (even) to 1 (smoothstep); `hue` in degrees; `chroma: { peak, lightBias?, darkBias? }`; `anchor`, step → exact hex, whose hue and chroma replace `hue` and `peak` and blend by step between anchors. |
| `CategoricalRampDef` (`kind: 'categorical'`) | `steps`; `gates`, the palette generator's constraints but `count` and `anchors`; `anchors`, `{ name, hue, lightness, chroma? }`, each filling the step it names. |

A `ScaleDef` has `steps`, `base`, and exactly one of `step` (`base + step × i`), `ratio` (`base × ratio^i`), or
`factors` (`base × factors[i]`, one per step).

| `SemanticRule` | Derives |
|---|---|
| `{ ramp, step }` | That step. |
| `{ from, offset, dir }` | `offset` steps from where `from` lands on its ramp; `dir` is `lighter`, `darker`, or `away` (toward the farther end). |
| `{ ramp, contrast: { min, against } }` | The first step clearing WCAG `min` against every token in `against`, walking away from the surfaces toward the ramp end farther from them in lightness, then toward the other end, then the best step between them. Failing that, the best step and a `contrast-unmet` issue. |
| `{ ref, alpha? }` | An alias, optionally at an alpha. |
| `{ value }` | A fixed value. |

Every rule may carry `type`, `description`, and `check: { contrast, against }`, which is audited and never applied.

| Function | Returns |
|---|---|
| `derive(definition, selection = {}, lookup?)` | `DeriveResult`: `{ tokens, provenance, issues }` for one selection. `lookup(name)` finds a definition `extends` names. |
| `bake(definition, lookup?)` | `BakedTheme`: every selection folded into plain or `by`-varying tokens, references intact; `{ ...bake(def), extends: weaselTheme }` is a runtime `Theme`. |
| `bakeChain(definition, lookup?)` | The definition and every one it extends, baked, root first. |
| `mergeChain(definition, lookup?)` | The definition with its `extends` chain folded in, child entries winning. Throws on a cycle. |
| `axisDependencies(definition, lookup?)` | Token → `AxisDependency`, `{ own, all }`: the axes its own entry varies on, and those plus everything reachable through references. |
| `lightnessRamp(params)`, `categoricalRamp(steps, gates, anchors)` | Step → hex; the second also `feasible`. |
| `scale(steps, params)` | Step → `<n>px`, rounded. Throws unless exactly one rule is given, or when `factors` has the wrong length. |
| `declaredSteps(entry, scope?)` | The step names an entry declares. |

- **Issues are reported, never thrown**, and the tokens come back without what failed. An `Issue` is
  `missing-axis-value`, `untyped-pin`, `untyped`, `infeasible-ramp`, `contrast-unmet`, `check-failed`, or
  `invalid`. Cycles and dangling references throw.
- **`Provenance`** says which layer produced a token, by which rule, and whether a pin replaced it (`pinned`, with
  the rule's own result as `generated`).
- **`bake` still bakes a definition with issues**, because an editor bakes mid-edit; a branch `derive` could not
  produce is left out and falls through to the parent at run time.

The engine also exports the palette generator (`generate`, `Constraints`, `DEFAULT_CONSTRAINTS`, `anchorFromHex`)
and its OKLCH helpers (`toHex`, `toLch`, `contrast`, `deltaE`, `chromaCap`, and others); the emitters behind
`npm run gen:tokens` (`generateTokens`, `emitCss`, `cssValue`, `emitThemes`, `emitManifest`); and a client for the
dev server's theme store, `httpThemeApi(base?, fetch?)`, a `ThemeApi` with `list`, `get`, and `put`, where a `put`
answers `saved`, `conflict`, or `invalid` (`PutResult`). `serializeDefinition` writes a definition as the store
saves it.

### DTCG in and out

`toDtcg(theme): DtcgExport` writes a theme's own tokens as a DTCG document; `fromDtcg(doc): Theme`, in the root
entry, reads one back. `extends` is not written; pass it in the document to `fromDtcg`, which defaults it to
`weaselTheme`.

- **DTCG has one variant dimension**, so the plain groups (`primitives`, and `modes` by mode) hold mode with every
  other axis at its default. A tool that ignores extensions reads that.
- **The other axes ride in `$extensions["com.weasel.axes"]`**: `axes`, every axis; `varies`, token → the axes
  besides mode it depends on; and `overrides`, one layer shaped like the document per combination of non-default
  values some token varies by, keyed by the axes off their default (`density=compact`).
- **A theme's ramps and tints** ride in `com.weasel.ramps` and `com.weasel.tints`.
- **A token a mode leaves out** takes the document's primitive of that name, else the base theme's. A document
  without the axes extension loads with mode as its only axis.
- **`fromDtcg` throws** on a document with no string `name`, and on a malformed axes extension.

`parseTokenValue(type, text)` and `serializeTokenValue(type, value)` convert between a token's stored value and the
text a person edits; text that does not parse for its type is kept as text.

## Desktop themes

Each is a pins-only theme on its own entry, so an app that never asks for it never loads it. Each opens in light
mode, the only one the originals had; its dark mode is the theme's own. The system faces lead the font stacks and
are not bundled.

| Export | Entry | Extends | Look |
|---|---|---|---|
| `win9xTheme` | `@weasel-js/theme/themes/win9x` | `weaselTheme` | Windows 95 and 98: gray faces in two-pixel bevels, square corners, a navy-to-blue title strip, and the system sans at small sizes. |
| `classicMacTheme` | `@weasel-js/theme/themes/platinum` | `weaselTheme` | What every classic Mac OS look shares: the system faces and their sizes, square windows and fields, centered titles, and flat control faces. It names no color. |
| `platinumTheme` | `@weasel-js/theme/themes/platinum` | `classicMacTheme` | Mac OS 8 and 9's Platinum: light gray faces with a black outline and a soft two-tone edge, white fields, and pinstriped titles. |

They are defined in `win9x.theme.json`, `mac-classic.theme.json`, and `platinum.theme.json`. `mac-classic` has no
entry of its own: its theme is `classicMacTheme`, exported from the platinum entry. A System 7 look would be
`defineTheme({ name, extends: classicMacTheme, pins })`. The bevels and flat button faces are override hooks these
themes pin. To title every group as a window, wrap the app in `<DefaultMotif group={motifs.titlebar()}>` from
`@weasel-js/ui` ([§11.1](01-the-ui-kit.md)).

## Numbers

Oswald, the kit's UI face, has proportional digits. `faces.css` declares a second family, `Oswald Tabular`, covering
only the digits, plus and minus, the dollar sign, the figure space, the comma, and the period, each digit in one
advance at every weight. `--wzl-font-numeric` is `'Oswald Tabular', var(--wzl-font-ui)`, so digits come from the
tabular face and everything else falls through to the UI face.

`numeric.module.css`'s `.numeric` is the one definition of numeric text: `--wzl-font-numeric` with
`font-variant-numeric: tabular-nums`. Compose it, mix it into Less, or put its class on the element; never restate
the pair. `npm run check:numeric` holds every stylesheet to that.

## Code

`--wzl-font-code` sets code snippets and inline code, in `Noto Sans Mono ExtraCondensed` ahead of `--wzl-font-mono`.
Other monospaced text, such as ids and readouts, reads `--wzl-font-mono`. `--wzl-font-size-code` is inline code's size
against the text around it: 90% at 13px and below, rising to 100% at 14px. The size suits the face, so a theme that
pins `font-code` pins `font-size-code` with it, as the desktop themes do.

| Stylesheet | Gives |
|---|---|
| `numeric.module.css` | `.numeric`, above. |
| `highlight.module.css` | `.highlight`: an item a list marks for attention, not one the user picked, in `--wzl-secondary` with `--wzl-fg-inverse` text, one weight step heavier. `.highlightWeight` is the weight alone; an app whose text is off the theme's normal weight sets `--wzl-highlight-from`. |
| `capText.module.css` | `.capText`: `text-box: trim-both cap alphabetic`, so a centered label's capitals sit on the control's middle. |
| `inherited.module.css` | `.inherited`: a value in effect but not chosen here, drawn in the secondary accent rather than dimmed. It remaps every accent token, since each resolves where it is declared. |
| `sizer.module.css` | `.sizer`: holds a box at the width of the widest of its children, each an invisible candidate stacked in one grid cell. |
| `fonts.css` | `faces.css` plus the document font: `:root`, and at no specificity any `[data-wzl-theme]` root or element stamping `data-wzl-mode` or `data-wzl-density`, set in `--wzl-font-ui` at `--wzl-font-weight-normal`. A theme varying its font along an axis of its own needs the same rule for that axis's attribute. |
| `faces.css` | The `@font-face` rules alone: Oswald, Oswald Tabular, Inter, and Noto Sans Mono ExtraCondensed, served from the package. |

Without `fonts.css` the token stacks fall back to `system-ui`; nothing is fetched from a third-party host either
way.

## Read from

`packages/theme/package.json`, `README.md`, `tsup.config.ts`, `fonts/README.md`, and in `packages/theme/src/`,
`index.ts`, `engine.ts`, `prefs.ts`, `model/definition.ts`, `model/tokenGroup.ts`, `model/chainTokens.ts`,
`generated/manifest.ts`, `generated/themes.ts` (its types and heads), `generated/tokens.css` (its selectors),
`model/axes.ts`, `apply/colorMode.ts`, `apply/useColorMode.ts`, `model/theme.ts`, `model/resolveTheme.ts`,
`apply/applyTheme.ts`, `apply/themeSheet.ts`, `apply/warnOnce.ts`, `apply/scrollbars.ts`, `model/store.ts`, `react.tsx`,
`values/tokenPx.ts`, `values/currentColor.ts`, `values/colorSource.ts`, `values/colorList.ts`,
`values/colorListItems.ts`, `values/boxShadow.ts`, `values/cssNumber.ts`, `values/appearance.ts`, `values/panel.ts`,
`hooks.ts`, `hooks/controls.ts`, `hooks/frame.ts`, `hooks/panels.ts`, `values/blendTheme.ts`, `prefs/schema.ts`,
`prefs/pins.ts`, `prefs/tokens.ts`, `prefs/leaf.ts`, `engine/derivation/derive.ts`, `engine/types.ts`, `engine/bake.ts`,
`engine/derivation/ramps.ts`, `engine/derivation/scales.ts`, `engine/settling/merge.ts`, `engine/derivation/deps.ts`, `engine/derivation/semantics.ts` (its exports),
`engine/color/generate.ts`, `engine/color/oklch.ts`, `engine/emit/css.ts`, `engine/emit/dtcg.ts`,
`engine/emit/tokens.ts`, `model/dtcg/fromDtcg.ts`, `model/dtcg/types.ts`, `model/dtcg/resolve.ts`,
`model/dtcg/value.ts`, `themes/win9x.ts`, `themes/platinum.ts`, the three `.theme.json` files' heads, and the CSS files;
`packages/registry/src/values/grade.ts`; and `docs/traps/css-theme.md` (2026-12-13).

Not yet covered here, and still to be read from the source: the scrollbar tokens and the rules
`scrollbarRules` writes; how `engine/emit/css.ts` splits a theme per axis set; `engine/settling/steps.ts`,
`engine/derivation/references.ts`, and `engine/settling/entries.ts` in detail; the palette generator's statistics and placement
(`paletteStats.ts`, `placement.ts`, `hueSearch.ts`); and the built-in theme's token list itself, which
`TOKEN_MANIFEST` carries.
