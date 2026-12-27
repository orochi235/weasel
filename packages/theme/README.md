# @weasel-js/theme

Design tokens shared by `@weasel-js/ui` and `@weasel-js/hud` — generated from a theme
definition into CSS custom properties plus a parallel TS export.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/theme).

## Install

```sh
npm install @weasel-js/theme
```

## Usage

```ts
import { THEMES, TOKEN_MANIFEST, type TokenName } from '@weasel-js/theme';
import '@weasel-js/theme/tokens.css';   // required — component styles read these
import '@weasel-js/theme/fonts.css';    // optional — bundled Oswald, Inter, and Noto Sans Mono
```

`tokens.css` is required; component styles reference the custom properties it
declares. `fonts.css` is optional — skip it and the token font stacks fall back
to `system-ui`. It sets `:root`'s font as well as declaring the faces; import
`@weasel-js/theme/faces.css` instead for the `@font-face` rules alone. Nothing is fetched from a third-party host either way.

Modes are selected with a data attribute, which cascades:

```html
<html data-wzl-mode="light">
```

Each axis attribute holds until an inner element stamps that axis again, and a
theme holds until an inner element stamps another one. An element can stamp one
axis and keep the rest from its ancestors:

```html
<html data-wzl-mode="light">
  <section data-wzl-theme="acme" data-wzl-mode="dark">
    <aside data-wzl-mode="light">           <!-- acme, light -->
      <div data-wzl-density="compact">…</div>     <!-- acme, light, compact -->
    </aside>
  </section>
</html>
```

## Custom themes

```ts
import { defineTheme, applyTheme } from '@weasel-js/theme';

const acme = defineTheme({
  name: 'acme',
  pins: {
    'accent-base': '#ff3366',                    // aliases rebase onto it
    surface: { by: 'mode', light: '#fffdf8' },   // dark keeps the base's
  },
});

applyTheme(document.documentElement, acme, { mode: 'light' });
```

`applyTheme` returns a release. Applying to the same element again replaces
what it held, so a page restyling its root never calls it; call it when a
themed subtree goes away, and its rule leaves the stylesheet once nothing
else holds it. The rule goes into the document or shadow root the element
lives in, so a popout window and a shadow tree are themed like any other.


`extends` defaults to the built-in theme, so a partial theme can never be
accidentally incomplete. Overriding a primitive rebases every alias that
references it — set `accent-base` and `--wzl-accent` and `--wzl-glass-tint`
both follow.

Themes exported from a design tool load through `fromDtcg(json)`.
`interstellarTheme` in `@weasel-js/labkit` is a worked example of the other
path: a pins-only definition in JSON, passed to `defineTheme`.

In React, `<ThemeProvider theme={acme} selection={{ mode: 'light' }}>` from
`@weasel-js/theme/react` does the same and publishes the resolved record via
`useTheme()` — which is how canvas and WebGL surfaces stay in sync without
reading the DOM.

`--wzl-fg-muted` and `--wzl-fg-subtle` are not fixed colors: each is the text
color in effect where it is used, at a lower alpha (`rgb(from currentColor r g b
/ 0.7)`), so muted text on an accent fill steps down from the on-accent text
beside it. The resolved record carries that CSS as is, because a canvas has no
`currentColor`; flatten it with `resolveCurrentColor(value, resolved['--wzl-fg'])`,
passing the color of the text it is drawn beside.

## Between two modes

`blendTheme(theme, weights, selection?)` is the theme partway between values
of its axes, as `resolveTheme` returns one:

```ts
blendTheme(acme, { mode: { dark: 0.25, light: 0.75 } });
```

It resolves the theme at each weighted selection and mixes what each token
resolved to: a color in OKLCH, `currentColor` at an alpha by that alpha, a
number with one unit linearly, and anything else the heaviest selection's. `applyTheme(el, theme, selection, { weights })`
holds that blend where it would hold the selection, so calling it with the
next weights is one frame of a crossfade.

## As a prefs schema

`@weasel-js/theme/prefs` turns a theme into a `@weasel-js/prefs` schema, and a
store over that schema back into a theme:

```ts
import { openPrefsSync } from '@weasel-js/prefs';
import { applyTheme, weaselTheme } from '@weasel-js/theme';
import { themeFromPrefs, themePrefsSchema, themePrefsSelection } from '@weasel-js/theme/prefs';

const store = openPrefsSync(themePrefsSchema(weaselTheme), { storage, prefix: 'theme.' });
store.set('accent.accent-base', '#ff3366');
store.set('surface.surface', '#fffdf8', { at: { 'axis.mode': 'light' } });

applyTheme(document.documentElement, themeFromPrefs(store, weaselTheme), themePrefsSelection(store));
```

The schema holds an `enum` per axis under `axis` (`axis.mode`,
`axis.density`) and a page per token group, each token at `<group>.<token>`
with no `--wzl-`: a `color`, a `number` in the token's unit, or a `string` of
CSS text for a value neither holds, such as a font stack or a `var()`. A token
that follows one edited as text is text too, so it can show whatever that one is
set to. Override hooks are leaves too. A token is scoped by the axes its value differs along,
each open, so editing `surface` in dark changes dark only and a font family
changes everywhere; a pin's `scope: ['mode']` adds an axis its value does not
differ along yet. Its default is what the theme resolves to, folded along those
axes (`defaultScope`), so a store nothing was written to reads the theme as it
is.

`themePrefsPins(store)` is the `pins` those values amount to. Only a leaf with
a value of its own is a pin, so a token left alone keeps its rule: pin
`accent-base` and `--wzl-accent` still follows it. A store reads such an alias
from the base theme, where it has not moved; `themePrefsValues(store, base)`
gives the values and scopes for a form with each unset leaf read from the pinned
theme.

## Desktop themes

Each is a pins-only theme over the built-in one, on its own entry so an app
that never asks for it never loads it:

```ts
import { applyTheme } from '@weasel-js/theme';
import { win9xTheme } from '@weasel-js/theme/themes/win9x';

applyTheme(document.documentElement, win9xTheme);   // opens in light mode
```

- `win9xTheme`: Windows 95 and 98. Gray faces in two-pixel bevels, square
  corners, a navy-to-blue title strip, and the system sans at 11, 12, or 14px
  by density.
- `platinumTheme`, from `@weasel-js/theme/themes/platinum`: Mac OS 8 and 9's
  Platinum. Light gray faces with a black outline and a soft two-tone edge,
  rounded buttons, white fields, and pinstriped window titles centered on the
  strip. The same entry exports `classicMacTheme`, which it extends: the faces,
  sizes, and geometry every classic Mac OS look shares, with no color of its
  own. A System 7 theme is `defineTheme({ name, extends: classicMacTheme, pins })`
  with that era's colors and edges.

They open in light mode, the only one the originals had; the dark mode is the
theme's own. The system faces are named first in the font stacks and are not
bundled, so a machine without them draws the next face in the stack. The
bevels and flat button faces are override hooks the theme pins (see below),
which the controls in `@weasel-js/ui` read wherever they draw a raised face, a
well, or a button that stays down; the description of each hook lists them.
To title every group as a window, wrap the app in
`<DefaultMotif group={motifs.titlebar()}>` from `@weasel-js/ui`.

## The engine

`@weasel-js/theme/engine` is for authoring layered theme definitions: seeds,
generated ramps and scales, semantic rules, components and pins. `derive`
produces a definition's tokens for one selection, with where each came from and
any issues; `bake` folds every selection into the tokens a runtime `Theme`
holds; `toDtcg` writes a theme out as a DTCG document. The runtime entry never
loads it.

```ts
import { bake, derive } from '@weasel-js/theme/engine';
import { weaselTheme, type Theme, type ThemeDefinition } from '@weasel-js/theme';

const slate: ThemeDefinition = {
  name: 'slate',
  axes: { mode: { default: 'dark', values: { dark: { scheme: 'dark' }, light: { scheme: 'light' } } } },
  ramps: { slate: { kind: 'lightness', steps: ['100', '500', '900'], lightness: [0.96, 0.22] } },
  semantics: {
    surface: { by: 'mode', dark: { ramp: 'slate', step: '900' }, light: { ramp: 'slate', step: '100' } },
    fg: { by: 'mode', dark: { ref: 'slate-100' }, light: { ref: 'slate-900' } },
  },
};

const { tokens, provenance, issues } = derive(slate, { mode: 'light' });
const theme: Theme = { ...bake(slate), extends: weaselTheme };
```

### Axes in DTCG

DTCG has one variant dimension, so a document from `toDtcg` holds mode in
`modes` and every other axis at its default value. That part is plain DTCG: a
tool that ignores extensions reads a theme at `density=comfortable` (or whatever
each axis defaults to). The other values ride in the root's
`$extensions["com.weasel.axes"]`, which `fromDtcg` reads back:

```json
"$extensions": {
  "com.weasel.axes": {
    "axes": { "mode": { … }, "density": { "default": "comfortable", "values": { "compact": {}, "comfortable": {}, "roomy": {} } } },
    "varies": { "gap": ["density"] },
    "overrides": {
      "density=compact": { "primitives": { "dimension": { "$type": "dimension", "gap": { "$value": "2px" } } }, "modes": {} },
      "density=roomy":   { "primitives": { "dimension": { "$type": "dimension", "gap": { "$value": "8px" } } }, "modes": {} }
    }
  }
}
```

- `axes` — every axis the theme resolves with, mode included.
- `varies` — for each token that depends on an axis besides mode, which ones.
- `overrides` — a layer shaped like the document (`primitives` and `modes`) for
  each combination of non-default values some token varies by. The key names
  only the axes off their default, in axis order: `density=compact`,
  `density=roomy,contrast=high`.

A token listed in `varies` takes its value at a selection from the layer whose
key matches that selection's non-default values on its own axes — the plain
groups when all are at default. Absent from that layer, it has no value there
and falls through to the theme it extends. Axes a token varies by
independently cost one layer per value; only a token whose value depends on two
axes at once adds layers for their combinations. This follows the same idea as
the DTCG resolver module's modifiers and Tokens Studio's theme groups: a base
set plus per-dimension overrides rather than one mode per combination.

A theme's own ramps (ramp name to step names) and tint list ride beside it in
`$extensions["com.weasel.ramps"]` and `$extensions["com.weasel.tints"]`.

## Editing tokens

`src/generated/` is generated — never edit it. Change `themes/weasel.json`,
then:

```sh
npm run gen:tokens -w @weasel-js/theme
```

CI re-runs the generator and fails if the committed output differs.

Token names are the definition's keys: `fg-muted` becomes `--wzl-fg-muted`, and
a reference in a pin's value is written `{fg-muted}`, while a semantic's `ref`
names the token bare (`"ref": "gray-800"`).

## Override hooks

Some custom properties restyle kit components and **the built-in theme does
not declare them**: `--wzl-swatch-size`, `--wzl-timeline-label-w`,
`--wzl-number-field-width` and the rest. Kit CSS reads each one with a
fallback, so setting it on any container is what changes it, and leaving it
alone takes the fallback:

```css
.dense-panel { --wzl-swatch-size: 20px; --wzl-number-field-width: 6ch; }
```

They are declared by family in `src/hooks/` and land in `TOKEN_MANIFEST` with
`hook: true`, which is where to find the current list, each one's fallback and
what it sizes:

```ts
import { TOKEN_MANIFEST } from '@weasel-js/theme';
const hooks = TOKEN_MANIFEST.filter((t) => t.hook);
```

A theme built with `defineTheme` can pin one too, which is how a theme changes
what a token cannot say: `--wzl-bevel-raised`, `--wzl-bevel-sunken` and
`--wzl-bevel-pressed` are the box shadows of a raised face, a well and a pressed
button, and the `--wzl-button-*` hooks replace a Button's glass with a flat
face. A pin's value is fixed where the theme is applied, so one written with
`var()` does not follow a token a container overrides further down.

They stay out of `tokens.css` on purpose. A `:root` value would outrank the
fallback written beside every read, so the two would have to agree forever, and
`npm run check:token-reads` would stop requiring that the fallback be there at
all. Adding a hook means adding it to its family in `src/hooks/` and regenerating.

## Licenses

Code is MIT. The bundled fonts are SIL Open Font License 1.1 — see `NOTICE`
and `fonts/README.md`.
