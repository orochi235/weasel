# @weasel-js/ui

UI chrome primitives for weasel apps (properties panel, etc.), with no dependency on a weasel canvas. The
components bound to one, such as `SelectionPanel` and `Rulers`, are `@weasel-js/ui-canvas`.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/ui).

New to the kit? [The concepts doc](https://github.com/orochi235/weasel/blob/main/packages/ui/docs/concepts.md) introduces the ideas a UI built on it leans on: composing
with slots, the appearance props, sizing, motifs, scopes, edit callbacks, `Along` and `Sequence`.

## Install

```sh
npm install @weasel-js/ui
```

## Usage

```tsx
import '@weasel-js/theme/tokens.css';
import '@weasel-js/ui/style.css';
import { Button } from '@weasel-js/ui/components/Button';
import { Checkbox } from '@weasel-js/ui/components/Checkbox';

export function SnapControls({ snap, setSnap }: { snap: boolean; setSnap: (on: boolean) => void }) {
  return (
    <>
      <Button onClick={() => setSnap(false)}>Reset</Button>
      <Checkbox isSelected={snap} onChange={setSnap}>Snap</Checkbox>
    </>
  );
}
```

Both stylesheets are required: component styles ship as one bundled file, and read the design tokens
`@weasel-js/theme/tokens.css` declares. Each component has an entry of its own or of its family,
`@weasel-js/ui/components/<Name>`, so a bundle holds only the ones it imports; the main entry re-exports them all. A
family shares one: `PrefsForm` and `PrefsDialog` come from `components/Prefs`, and `PropertyPanel`, `PropertyField`
and `PropertyRow` from `components/Properties`.

Components that draw glyphs (`Transport`'s play and pause buttons, `COLOR_MODE_OPTIONS`, a paint field's kind bar,
tool palettes) look them up by name in the icon registry. Mount one at the app's root; `kitIcons`, from
`@weasel-js/ui-canvas`, holds every kit table (`@weasel-js/ui/icons` has ui's alone):

```tsx
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';

<IconRegistryProvider icons={kitIcons}><App /></IconRegistryProvider>
```

In development a glyph left unregistered draws a question mark and warns once in the console. The build plugin that
trims the tables to the glyphs an app uses is in
[icons](https://github.com/orochi235/weasel/blob/main/docs/icons.md).

A `Slider` or `BandEditor` that maps values onto its track non-linearly takes a
scale from `@weasel-js/scale`: `<Slider scale={logScale} … />`. `Plot2D`'s
generated ticks and the `Timeline` ruler's come from the same scales, and a
custom `TickSettings.format` receives their `TickFormatCtx`.

## Numbers in the user's locale

Number fields show and read numbers in one locale: `2,5` and `1.500` in German. That covers `UnitField`, `NumberField`,
the number rows of `PrefsForm`, `PropertyPanel` and `SelectionPanel`, and the context menu's number rows. The locale
is the nearest `I18nProvider`'s, else the browser's language, else `en-US`, so one provider sets them all:

```tsx
import { I18nProvider } from '@weasel-js/ui';

<I18nProvider locale={userLocale}>
  <App />
</I18nProvider>
```

Take `I18nProvider` from `@weasel-js/ui`, not from a `react-aria-components` of your own: a second copy of React Aria
keeps a locale the fields never see. `UnitField`'s `locale` prop sets one field alone, and `useFieldLocale(locale?)`
returns the locale a field settles on, for a field of your own. A locale whose numbers would not read back as shown
falls back to Latin digits, then to `en-US`.

## Fields, names and focus

`Field` lays a label, an optional value readout, a description and an error around a control, and the control takes
its accessible name, description and error from them, so the label is written once:

```tsx
<Field label="Opacity" description="Of the whole layer." output={`${v}%`}>
  <Slider min={0} max={100} thumbs={[{ value: v }]} onInput={([t]) => setV(t.value)} />
</Field>
```

A field of several controls takes `group`: it becomes a group named by its label, and each control names itself.
A `PropertyRow` is a field the same way. A control of your own joins in by spreading `useFieldControl()` onto its
focusable element; one that names itself (`aria-label`, `aria-labelledby`, or a label of its own) keeps its own
name and id, and still takes the field's description and error.

Every control's `ref` reaches the element focus goes to:

| Control | `ref` reaches | Root |
|---|---|---|
| `Input`, `NumberField`, `UnitField`, `ComboBox` | the `<input>` | |
| `TextArea` | the `<textarea>` | |
| `Select`, `MenuButton` | the trigger `<button>` (`Select`'s `id` too) | |
| `Checkbox`, `Switch` | the `<input>` | `rootRef`: the `<label>` |

## Labels that shorten to fit

A `FitLabel` holds a label's forms, longest first, and shows one picked by the nearest `FitScope`. A scope measures
one element; while that element overflows, every label in it steps down one form, together, and one with fewer forms
holds its last. Widening the element past where it stepped brings the full forms back. `labelForms(name, short)`
builds the list from a control's name and its `short` forms, and the name stays the accessible name whatever shows.

`SegmentedBar` and `Bar` run a scope already, so a `FitLabel` passed to either shortens with no setup; `KeyBank` runs
one too. For a strip of your own:

```tsx
function StatusLine() {
  const ref = useRef<HTMLDivElement>(null);
  const fit = useFitScope(ref);
  return (
    <div ref={ref} className="status">
      <FitScope value={fit}>
        <FitLabel forms={['Selection: 3 objects', '3 objects', '3']} />
        <FitLabel forms={['Zoom: 100%', '100%']} />
      </FitScope>
    </div>
  );
}
```

Only the scope's element is measured, so its CSS has to hold it to its room whatever it shows: `overflow: hidden`
and `max-inline-size: 100%`, plus `min-inline-size: min(var(--fit-natural, 0px), 100%)` for a box sized to its
content, since `--fit-natural` is its width at the full forms. On a flex line that floor takes a sibling's room, so there
`data-fit-room` reads `shared`, for `flex-basis: var(--fit-natural)` instead. With `axis: 'block'` the room runs down the
element rather than across it, for a column, and every size is a block one. Once every label is at its last form and it still
overflows, the element carries `data-fit-spent`, for a layout to give it more room. A scope inside another steps at
least as far as the outer one, so a control in a strip shortens along with the strip.

Given `scale`, as in `useFitScope(ref, { scale: { min: 0.6, property: '--fit-scale' } })`, the scope also shrinks
type: members that join through `useFitScale()` each measure the scale their content fits their own box at, and
every one prints at the smallest any of them needs, floored at `min` and published on the element as `property`.
`KeyBank` fits its keys' legends this way. The forge stories under `ui/FitLabel` show each of these.

## License

MIT
