# 31. Themes, icons, and cursors

Stoat's chrome has taken every color and length from the kit's built-in theme, its box tool has worn a glyph the
editing package draws, and its cursors have been ones the kit ships. This chapter covers what decides how an app
looks: the theme, whose tokens are the one source of appearance for CSS and for the canvas; icons, which are named
in namespaces; and cursors, which are authored as glyphs. The step gives Stoat a theme of its own in a light and a
dark mode, which the chrome it paints on the canvas follows, a glyph of its own for the box tool, and a cursor of
its own for a link being drawn.

```weasel-embed
chapter: 31
width: 832
height: 720
```

On the File toolbar, the switch after the grid's spacing holds the system's mode, Light, and Dark. Choose Light: the
chrome and the workspace around the page change, and the page and its boxes do not. Select Start, and the handle
at its right is the accent of the mode. Drag from the handle toward Work and watch the cursor. Open View and choose
Roomy. The box tool in the palette is a rounded box with the line of a label in it.

## Tokens

A **token** is a named value: a color, a length, a font stack, or a shadow. In CSS it is a custom property,
`--wzl-fg-muted`, and in a definition it is written bare, `fg-muted`. The kit's stylesheets take their colors and
lengths from tokens, and Stoat's has done the same, which is why this step restyles nothing to gain a light mode.
`@weasel-js/theme/tokens.css`, which Stoat's page imports, declares the built-in theme's values on `:root`. The
same values exist as TypeScript: `resolveTheme(theme, selection)` returns a `ResolvedTheme`, every token's final
value keyed by its custom property. It is pure and needs no DOM, so the record is the form a theme takes wherever
there is no cascade. [Tokens](reference/11-app-chrome/03-themes.md#tokens) lists the exports.

## Axes

A theme varies along **axes**. The built-in theme has `mode`, which is `dark` or `light`, and `density`, which is
`compact`, `comfortable`, or `roomy`. Each axis is an attribute, `data-wzl-mode` and `data-wzl-density`, beside
`data-wzl-theme` for the theme's name, and each cascades by itself: an element may stamp one and inherit the rest.
A mode also sets `color-scheme`, so the browser's own scrollbars and form controls follow. The values an app is
shown at belong to the person, so in Stoat they are preferences (Chapter 20), a leaf for each axis:

```ts
--8<-- "stoat/src/steps/31-themes/prefs.ts:stoat-prefs"
```

A `ColorModePreference` adds `auto`, the system's scheme, to the modes. The default is `dark`, the built-in
theme's own. The preferences dialog lists both leaves, and the View menu takes an alias of each, which for a
choice draws a row per option with the chosen one checked. [Axes](reference/11-app-chrome/03-themes.md#axes) has
the types.

## Defining a theme

`defineTheme({ name, pins })` builds a theme from **pins**: each replaces the token of its name, or adds one. What
it does not pin comes from the theme it extends, the built-in `weaselTheme` unless `extends` says otherwise, so a
small theme is never incomplete.

```ts
--8<-- "stoat/src/steps/31-themes/theme.ts"
```

A pin's value may vary with an axis: `{ by: 'mode', light: … }` supplies light and leaves dark to the base. A
value in braces is a **reference** to another token, resolved at each selection, so `stoat-chrome` is the accent
of whichever mode is on. Pinning a token that others refer to moves them too: pin `accent-base`, and `--wzl-accent`
follows. A theme reaches the page through `applyTheme(el, theme, selection)`, or in React through `ThemeProvider`,
which calls it on an element of its own:

```tsx
--8<-- "stoat/src/steps/31-themes/Stoat.tsx:themed-stoat"
```

The provider's element is a real `<div>` that takes a `className`, so it is Stoat's layout element and no wrapper
sits between the app and its frame. Applying a theme stamps the attributes on that element and holds one rule, in
an adopted stylesheet, carrying every token at that selection. A change of selection swaps the rule, and nothing
is mounted again. Handed a mode of `auto`, the provider applies the system's and follows it as it changes.

That rule's selector names the theme and each axis, and its sheet comes after every sheet an app writes, so a
stylesheet that restates a token there at the same specificity loses, without a warning. An app changes a token
by pinning it, and a size by choosing a density. The page around a step set its surface and text from the root's
tokens, and an inherited value is not worked out again where a token changes, so `.boxes` in `Stoat.css` now sets
its own `background`, `color`, and `font-size` from the tokens it carries.

A menu, a dialog, or a toast is drawn in a portal, and Chapter 30 said where: in the nearest ancestor that carries
a theme. That is now the provider's element, so a menu opened in light mode resolves light tokens.
[Defining a theme](reference/11-app-chrome/03-themes.md#defining-a-theme) has every field of a pin and what
`defineTheme` refuses.

## The canvas follows

A canvas has no cascade. A paint is a plain color, and `var(--wzl-accent)` means nothing to WebGL. What a canvas
shows is either document or chrome, and the mode touches only the second:

- **The document** is the paper, a box's fill and stroke, a label, a link, a lane. These are data, saved in the
  file, and a page is a white sheet under every theme. A theme changes none of them.
- **Chrome** is what the app draws to edit the document: the workspace around the page, handles, outlines. It is
  the app's, so it follows the theme.

The workspace costs nothing, since it is the canvas element's CSS background, `var(--wzl-workspace)`. The kit's own
chrome costs nothing either. Each of its colors is a **role**, a token's name and the color it is under no theme,
and a canvas resolves the roles it paints from the theme its element sits in: the selection outline from
`--wzl-canvas-selection`, the resize handles from `--wzl-canvas-handle`, guides from `--wzl-canvas-guide`. When the
mode changes, the canvas draws again.

The chrome Stoat paints itself is Chapter 18's connection handle, which was a fixed blue. It declares two roles of its
own, over Stoat's tokens:

```ts
--8<-- "stoat/src/steps/31-themes/handle.ts:handle-colors"
```

An affordance's regions are asked for at every draw, and are handed the state of the view drawing. So the handle's
region asks `chromeColorFrom(state, HANDLE_FILL)` there and gets that canvas's color now. A layer's `draw` asks the
same of the data it is handed. No layer is rebuilt and no canvas is mounted again.

A host that has no cascade to read, or wants one canvas unlike the page, hands it a record instead:
`<SceneCanvas chromeColors>` takes colors by token name, and `useTheme().resolved` is one as it stands.
[Reaching the canvas](reference/11-app-chrome/03-themes.md#reaching-the-canvas) has the helpers a painter of
document content uses on that record, `tokenPx` for a length among them.

## Stances, grades, and emphasis

Chapter 30 met the appearance props as hints a component takes. The theme is where they get their meaning. A
**grade** is `info`, `success`, `warn`, or `danger`, and each paints with a token: `--wzl-danger` for the last. A
**stance** is the angle a component comes from, such as `aside`, `debug`, or `confirm`, and it looks the same on
every surface that takes one, because a surface reads its look from the stance's own tokens and a theme declares
only where a stance differs. **Emphasis** is `high` or `low`. A hint is not a style: each component decides what
to draw from it. Stoat grades the one button whose press cannot be undone:

```tsx
--8<-- "stoat/src/steps/31-themes/Preferences.tsx:reset-button"
```

A ghost button with a grade stays quiet until the pointer is on it, then shows the grade's color. [The appearance
vocabulary](reference/11-app-chrome/03-themes.md#the-appearance-vocabulary) lists the stances and the slots each
may restyle.

## Overriding one component

An **override hook** is a custom property a kit stylesheet reads with a fallback and no theme declares:
`--wzl-number-field-width`, `--wzl-swatch-size`, and many more. Setting one on a container restyles the components
under it and nothing else. The dock reads `--wzl-dock-gap` for the space between bars that share a row, and Stoat
widens it:

```css
--8<-- "stoat/src/steps/31-themes/Stoat.css:stoat-dock"
```

Drag one toolbar onto another's row to see it. Hooks stay out of `tokens.css` on purpose, since a value on `:root`
would outrank the fallback written beside every read. A theme may pin one, and a container below still overrides
the pin. [Override hooks](reference/11-app-chrome/03-themes.md#override-hooks) says where the list is.

## A theme the user edits

Stoat's leaves for the mode and the density are the small form of a larger idea. `@weasel-js/theme/prefs` turns a
whole theme into a preferences schema, and a store over it back into a theme: `themePrefsSchema(theme)` is a group
with a choice for each axis and a leaf for every token and hook, and `themeFromPrefs(store, base)` is `base` with a
pin for each leaf the person has set. Since it is a schema, Chapter 21's surfaces draw it, and a theme editor is a
preferences form. This step does not mount it: a leaf for every token is hundreds of rows in a dialog made for a
few. [A theme as a prefs schema](reference/11-app-chrome/03-themes.md#a-theme-as-a-prefs-schema) has the bridge.

The package holds more than this step uses: `blendTheme` mixes a theme partway between values of an axis, for a
crossfade between modes ([Blending between modes](reference/11-app-chrome/03-themes.md#blending-between-modes));
[the engine](reference/11-app-chrome/03-themes.md#the-engine) bakes a theme from seeds, ramps, and rules, and
writes one as DTCG, the design-token interchange format; and
[desktop themes](reference/11-app-chrome/03-themes.md#desktop-themes) restyle the kit as older desktops.

## Icons

Chapter 16 gave the box tool a glyph by name, `icon('editing:rect')`: an `IconRef`, a name qualified by the
namespace of the package that draws it. A package or an app that draws glyphs of its own does so in an `icons`
directory beside its source. Each glyph is the body of an SVG on a 20 by 20 frame, stroked in `currentColor` so it
takes the color of the text around it:

```js
--8<-- "stoat/icons/tools.mjs"
```

A box in Stoat is a rounded rectangle with a label, so the glyph says that. Its coordinates are worked out and not
drawn by eye: chrome shows a glyph at 16 pixels, and a straight stroke centered on a pixel there is one sharp row.
[Drawing a glyph](reference/11-app-chrome/04-icons.md#drawing-a-glyph) has the rules.

`icons/index.mjs` names the app's namespace, `guide-stoat`, its owner, and the sets it draws. From it
`npm run gen:icons` writes `icons.gen.ts`, the app's `icon()` and the type of its names, and `icons.table.ts`, the
**table**: the namespace, its owner, and each glyph's body. A namespace has one owner, and a registry refuses a
table from any other that claims it. A component finds a glyph by asking the registry above it, so `Stoat.tsx`
hands `<WeaselProvider icons>` the kit's tables and then its own, in one constant list, since a new list registers
them all again. The tool then names its glyph bare:

```ts
--8<-- "stoat/src/steps/31-themes/tools.ts:box-tool"
```

A bare name means the caller's own namespace and nothing else, and any other package's glyph is still written
qualified. An icon that says what a press does to something, as "add a page" does, is a pair: `{ name, mark }`, an
`IconSpec` whose mark is one of the kit's `ui:mark*` glyphs, set in the subject's corner when it is drawn. The
subject is drawn whole, with no plus in it. Stoat's buttons that add things show the kit's own glyphs, so this step
composes none. [Specs with marks](reference/11-app-chrome/04-icons.md#specs-with-marks) has the geometry.

Stoat registers whole tables, so its bundle carries every glyph in them. The `weaselIcons` build plugin is for an
app that wants only the glyphs it names: it rewrites each `icon('box')` into its qualified name, collects those
names across the build, the kit's included, and offers the result as a module to hand the provider. Stoat's build
does not mount it. [Shipping only what a build
names](reference/11-app-chrome/04-icons.md#shipping-only-what-a-build-names) covers its modes.

## Cursors

Chapter 18 gave the connection handle a cursor from a spec: a shipped glyph with a shipped **mark**, the small
sign in the corner that names the operation. The box tool takes one too, in the listing above: `cursorFor` bakes
the crosshair with the `rect` mark, which is what the kit's own rectangle tool shows. An app takes the shipped
piece first. But no shipped mark says "link": while a link is dragged from a handle to a box, the crosshair is
right for aiming and nothing names what the drag is making. That is the one place Stoat authors a cursor:

```ts
--8<-- "stoat/src/steps/31-themes/cursors.ts"
```

A **glyph** is a square `box`, a `hotspot`, and paths, each tagged with a role: `ink` is filled, `stroke` is an
unfilled line of a given width, `detail` is a division drawn inside a silhouette, and `accent` is a literal
color. Path data is absolute `M`, `L`, circular `A`, and `Z`, and nothing else. A mark is the same in a box of its
own. A glyph that can carry a mark declares a slot, and `markedGlyph` scales the mark into it and moves the glyph,
hotspot included, to make room. `bakeCursor` turns the result into a CSS cursor: an SVG image, then the keyword
shown where the image is refused. It reaches the screen through a seam Chapter 18 listed, the action's
`activeCursor`, which is shown while the drag runs:

```ts
--8<-- "stoat/src/steps/31-themes/connect.ts:cursors"
```

Ink is one dark color with a white halo around it, and neither follows the theme. A cursor lies over the white
page, the dark or light chrome, and whatever a box is filled with, and the halo keeps it legible on all of them.
`haloFitsInBox(glyph)` says whether the halo stays inside the glyph's box, where the baked image would otherwise
clip it. A cursor too large for a CSS image, or sized in world units so it tracks zoom, is painted on the canvas
at the pointer instead: `brushRing(radius, unit)` is the usual one, and the canvas mounts the layer that draws it.
Stoat has no brush. [Cursors](reference/05-input/17-cursors.md) has the rest.

## The example

| File | Change |
|---|---|
| `theme.ts` | New. `stoatTheme`: the workspace pinned in light mode, and Stoat's own tokens for the chrome it draws. |
| `prefs.ts` | The `appearance` group: the mode and the density. `menus.ts` gives the View menu an alias of each. |
| `Stoat.tsx` | `Stoat` registers Stoat's table beside the kit's. `ThemedStoat` reads the leaves and renders the provider as the app's element. |
| `toolbars.tsx` | The File bar holds a `ColorModeControl`, the kit's switch for a `ColorModePreference`, over the same leaf. |
| `handle.ts` | The connection handle's colors are roles over Stoat's tokens, resolved at each draw. |
| `cursors.ts` | New. The link mark, set in the crosshair and baked. `connect.ts` shows it while the drag runs. |
| `tools.ts` | The box tool's cursor, and its glyph by a bare name. |
| `Preferences.tsx` | "Reset preferences" is graded. |
| `Stoat.css` | The app's element paints the theme's surface, the dock's gap is set, and the drop outline reads `--wzl-stoat-chrome`. |
| `icons/` | `tools.mjs` draws the glyph, and the generated `icons.gen.ts` and `icons.table.ts` carry it. |

`file.ts` did not change. The mode and the density go to `localStorage` with the other preferences, and the file
this step saves is the file Chapter 30's saved.

## Testing the step

```tsx
--8<-- "stoat/src/steps/31-themes/Stoat.browser.test.tsx"
```

The first test resolves the theme with no page at all: the workspace differs from the built-in theme's in light
mode only, and Stoat's token is the accent in both. The second chooses Light on the switch, reads the attributes
on the provider's element and the surface a button and the canvas compute, then opens the View menu and finds it
inside that element with the light surface. The third reads the handle's pixel against the token in each mode,
and the paper's and a box's fill, which stay. The fourth compares the box tool's button with the table's glyph.
The fifth checks that the halo fits, drags a link and reads the canvas's cursor during the drag, then reads the
box tool's. The last saves, changes the mode and the density, saves again, and compares the files.

Each test removes the records it may write from `localStorage`, and none depends on the scheme of the machine it
runs on: with no record the mode is the leaf's default. A color read from the canvas is compared with the
resolved token, except the document's own. The tests run in a real browser because the claims are about one:
custom properties computed from an adopted stylesheet, pixels a canvas painted, and the cursor it is left holding.
