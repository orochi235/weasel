---
packages: [quantity]
---

# 2.5 Numbers with units

`@weasel-js/quantity` is numbers with a unit and a display: how they show, how a screen reader says them,
and how typed text reads back. It has one entry point, no React, and no DOM.

A prefs schema's number leaves take a display and a unit from here
([§12.1](../12-settings/01-schemas.md)), and the fields and readouts that show them are in
the UI kit ([§11.1](../11-app-chrome/01-the-ui-kit.md)). A container's `units` is a unit scope
([§3.8](../03-the-scene/08-what-a-container-does-for-its-children.md)). The guide teaches quantities in
[Chapter 20](../../20-schemas-and-stores.md).

## A quantity

```ts
type Quantity = number | Tagged;          // Tagged is { value, unit?, display? }
```

A bare number costs nothing. A tagged one keeps its unit and display as it moves, because every reader
goes through `amount` and every writer through `retag`.

| Function | What it does |
|---|---|
| `amount(q)` | The number a quantity holds. |
| `tag(value, display?, unit?)` | A tagged quantity. An absent display or unit is left off, so the JSON carries only what was set. |
| `retag(q, next)` | `next` in the shape of `q`: a bare number stays bare, and a tagged one keeps its unit and display. What an editor calls when it changes a value it was handed. |
| `displayOf(q, fallback?)` | The display `q` carries, else `fallback`. A value's own tag wins over the default of whatever shows it. |
| `unitOf(q)` | The unit `q` is measured in, when it says. |

A `Display` is plain data, `{ kind, ...options }`, so a tagged value keeps its presentation through JSON,
history snapshots, and `structuredClone`. The behavior lives on the registered `DisplayKind` of the same
`kind`. Every kind honors two options: `infinity` and `tones`.

## Presenting

```ts
const view = qty(tag(1 / 12, fraction()));
view.text;    // '1/12'
view.spoken;  // '1 over 12'
```

`qty(q, fallback?, options?)` wraps a quantity in a `QuantityView`. Nothing about the view is stored: keep
the quantity, and wrap it where it is shown.

| `QuantityView` member | What it answers |
|---|---|
| `value`, `unit`, `display` | The amount, the tag's unit, and the display in effect: the value's own, else the fallback. |
| `parts` | The formatted value as `Part[]`. |
| `text`, `spoken`, `html`, `mathml` | The four forms. `mathml` is `undefined` for a kind with none. |
| `tone` | The value's `ValueTone`, when its display has `tones`. |
| `with(next)` | A view of `next` in this quantity's shape, as `retag` shapes it. |
| `parse(text)` | Typed text read through this quantity's display. `NaN` when it does not read. |
| `to(target, system)` | The same amount converted to another unit through a `UnitSystem`, and tagged with it. It converts from the unit the value shows in: its `unit` display's, else its tag's, else the system's base. |
| `toJSON()` | The quantity as given. |

| Function | What it does |
|---|---|
| `present(q, fallback?, options?)` | All forms at once, as a `Presentation`: `text`, `spoken`, `html`, `mathml?`, `stacked?`, and `tone?`. |
| `partsOf(q, fallback?, options?)` | The parts of `q` under its own display, else `fallback`, else `decimal`. |
| `partsToHtml(value, parts, tone?)` | Parts as the unstyled HTML fragment. |
| `textOf(parts)` | Parts joined into plain text. |
| `parseAs(text, display?, options?)` | Typed text read through a display. `NaN` when it does not read. |

- **Parts.** A `Part` is `{ type, value }`, one run named for what it is: `number`, `unit`, `currency`,
  `numerator`, `literal`. The text is the parts joined.
- **HTML is unstyled.** It is a `<data value>` wrapping one `<span data-part>` per non-literal part, and
  `data-part` is the whole styling surface.
- **`stacked`** is set when the display's `form` is `'stacked'` and the kind has a MathML form: a renderer
  that draws MathML draws it in place of `html`.
- **Locale.** `PresentOptions.locale` is a BCP 47 tag. It defaults to `defaultLocale()`: the browser's
  language as `fieldLocale` settles it, and `en-US` where there is none.
- **The minus sign is `MINUS_SIGN`** (U+2212), the same width as `+`, so columns of signed numbers align.

## Displays

Each builder returns a `Display` of the kind named for it. A kind reads its own text back through
`parseAs`, except `relative`.

| Builder | Shows | Options and defaults |
|---|---|---|
| `decimal()` | `1,234.57` | `places` fixes the decimals, trailing zeros included; otherwise up to `maxPlaces` (3) show. `grouping` (true). |
| `integer()` | `42` | Rounded. `grouping`. |
| `compact()` | `40.0K`, `2.00M` | Below 1,000 at `places` decimals; from 1,000 up at three significant figures with a suffix, so a readout holds one width; past 999T with an exponent. Spoken long: `2 million`. |
| `scientific()` | `1.23 × 10⁶` | `digits` (3). `engineering` keeps the exponent a multiple of three. `form: 'e'` writes `1.23e6`. Zero shows as `0`. |
| `percent()` | `25%` for 0.25 | `places` (0). `fixed` shows them always. Typed text reads as percent with or without the sign. |
| `fraction()` | `1/12`, `1 1/2` | `maxDenominator` (64, for a value under 1). `mixed` splits a whole part off. `form`: `'inline'`, `'diagonal'` (`¹⁄₁₂`), or `'stacked'`. `of` counts in a constant: `3π/4`. Has a MathML form. |
| `ratio()` | `1:12` | `maxDenominator` (64). |
| `multiplier()` | `2.5×` | `places` (2), or `figures` in their place. `symbol` (`×`). Typed `x` reads too. |
| `zoom()` | `150%`, `2.5x` | A percentage at 2x and below, a multiplier past it. |
| `unit(name?)` | `12mm` | `places` (2), `space` (false), `compact` (false), `accepts`, `spoken`. With no name, the unit comes from the value's tag. |
| `currency(code)` | `$12.50` | An ISO 4217 code. `places` defaults to the currency's own. |
| `duration()` | `1:02:03`, `2h 5m 3s` | The value is seconds, or the time unit it is tagged with. `style`: `'clock'` (default) or `'units'`. `places` (0) on the seconds. |
| `bytes()` | `1.2 MB`, `1 KiB` | `base`: 1000 (default) or 1024. `places` (1). |
| `instant()` | `Nov 26, 2026, 2:32 PM` | A point in time, as an offset from `origin` (Unix epoch milliseconds, default 0). `fields`, `iso`, `timeZone`. |
| `relative()` | `3 min. ago`, `in 2 hr.` | An offset from now; negative is past. `style` (`'short'`), `numeric` (`'always'`), `thresholds`, `smallest` (`'second'`). Typed text does not read back. |
| `roman()` | `XII` | `lower`. Outside 1 to 3999 it shows as a plain number. Spoken as the plain number. |
| `ordinal()` | `22nd` | English suffixes; in any other locale the number shows alone. |

- **`unit`'s `accepts`** is what a person may type: each unit mapped to its conversion into the shown one.
  Compound text such as `5ft 3in` reads when every term's unit is accepted, under any spelling the catalog
  knows.
- **`fraction`'s `of`** names a constant in `CONSTANTS` (`π`, `τ`, `e`) or gives a `NamedConstant`. It
  excludes `mixed`.
- **An instant and a duration share a space.** An instant plus a duration is an instant, and two instants
  apart are a duration, by plain arithmetic. `secondsPer(unit)` is the seconds in one of a time unit.

`nearestFraction(x, maxDenominator)` answers `[numerator, denominator]` in lowest terms. `toRoman` rounds to the
nearest whole number, with halves away from zero, and returns Roman numerals for rounded values from 1 to 3999.
`fromRoman` reads Roman numerals.

### Infinity

Every display shows ±Infinity, as `∞` (spoken `infinity`) unless it names its own word.
`withInfinity(display, text)` gives it one: `withInfinity(unit('ms'), 'never')`. An `InfinityText` is a
string, or `{ text, spoken?, negative? }`; the word for −Infinity defaults to `−∞`. `parseAs` reads the
display's own words back, and `∞`, `inf`, `infinity`, and `infinite` under any display.

### Tones

`withTones(display, tones)` colors a value by the band it falls in. A `Tones` is plain data on the
display:

| Field | Meaning |
|---|---|
| `stops` | A `Band<Tone>[]`, each `Tone` a CSS `color` and an optional `name`. A value takes the color of the last stop starting at or below it, clamped to the end colors past either end. `NaN` has no tone. |
| `over` | `[min, max]`. Set, each stop's `from` is a fraction of that range instead of a value. |
| `blend` | Mix neighboring colors in OKLab instead of stepping. A pair whose colors do not parse steps, and warns once. |
| `speak` | `false` keeps the tone's name out of the spoken text. |

`toneAt(tones, value)` and `toneOf(q, fallback?)` answer the `ValueTone` (`color`, `name?`, `index`)
without presenting. The HTML's `<data>` carries `data-tone`, the tone's name or else its index.
`rarityTones(over = [0, 1])` is a ready ramp of common, uncommon, rare, epic, and legendary.

### When the text next changes

`nextChangeFor(q, rate, fallback?, options?)` is how long until a quantity's text changes while it moves
at `rate`: what a live readout sleeps for between redraws. `nextChangeFor(12.2, 1, duration())` is 0.3. A
rate of 0 never changes. The kind answers where it has a `nextChange`; otherwise its text is searched by
`searchedChange`, which samples, and so misses a change the text undoes before the next sample.

## Kinds

A `DisplayKind` is the behavior behind one `Display.kind`.

| Member | Default | Meaning |
|---|---|---|
| `kind` | | The tag. |
| `format(value, display, ctx)` | Required | The value as `Part[]`. |
| `speak(value, display, ctx)` | The formatted text | The spoken form. |
| `parse(text, display, ctx)` | `parseNumber` | Typed text as a number. |
| `mathml(value, display, ctx)` | None | The MathML form, for a kind that has one. |
| `nextChange(value, rate, display, ctx)` | Searched | How long until `format`'s text changes for a moving value. |

`ctx` is a `FormatContext`: `locale`, and the `unit` the value is tagged with.

- **`registerDisplayKind(kind)`** adds a kind, or replaces a built-in one, and returns a function that
  removes it again, restoring whatever it shadowed. Each built-in is exported (`fractionKind`,
  `decimalKind`, and so on) to spread into a replacement.
- **An unknown kind resolves to `decimal`** and keeps its tag, so a document saved by an app with a custom
  kind still opens in one without it. `displayKindOf(display)` is that lookup.
- **`displayKindRegistry`** is the registry's `Reflection` ([§2.3](03-registries.md#reflection)).

`numberPart`, `intlParts`, `plural`, `signed`, and `spokenSign` are what a kind is written with:
`intlParts` is `Intl.NumberFormat`'s parts with the digit runs merged into one `number` part.

## Reading and writing numbers

| Function | What it does |
|---|---|
| `formatNumber(value, options?)` | A number for display, with the real minus sign. |
| `formatCompact(value, places = 0, locale?)` | The `compact` form. The suffix stays `K`, `M`, `B`, or `T` in every locale, so it reads back. |
| `parseNumber(text, units?, locale?)` | A typed number: sign, exponent, the locale's group and decimal separators, and a `k`, `m`, `b`, or `t` suffix. `NaN` for empty text, `0x10`, `Infinity`, and a number past the double range. |
| `parseSignedNumber(text)` | As `Number` reads, but accepting `MINUS_SIGN`. Empty text is 0. |
| `fieldLocale(requested?)` | The locale a number field shows and reads in: the one requested where every probe number reads back as itself, else that locale with Latin digits, else `en-US`. |
| `decimalPlaces(n)` | The decimal places `n` is written with, up to `MAX_DECIMAL_PLACES` (20). |

- **`parseNumber` falls back to `en-US`.** Text the locale's form does not read is tried as `en-US`, so
  `1.5` is still one and a half in `de-DE`. Where both read, the locale wins.
- **Given `units`, a trailing unit name is read first.** The longest match wins, exact case before any
  case, and a unit beats a magnitude suffix: with `m` accepted, `2m` is `2 * units.m`.

## Units

### Systems

A `UnitSystem` is `{ base, units }`: a conversion table from each unit name to the base unit. A
`UnitEntry` is a factor, or a `UnitScale` `{ factor, offset? }` with `base = value * factor + offset`, so
a scale that puts zero elsewhere is expressible.

| System | Base | Units |
|---|---|---|
| `IMPERIAL_INCHES` | `in` | `in`, `ft`, `yd`, `mi` |
| `METRIC_MM` | `mm` | `mm`, `cm`, `m`, `km` |
| `ANGLE_RADIANS` | `rad` | `rad`, `deg`, `turn` |
| `PIXELS` | `px` | `px` |

`CSS_LENGTH_UNITS` is CSS's absolute length units in px, at 96 px to the inch.

| Function | What it does |
|---|---|
| `resolveUnit(v, unitSystem?)` | A `UnitValue` (a bare number in base units, or `{ value, unit }`) as a number in base units. Throws for a unit the system does not carry. |
| `formatUnit(baseValue, displayUnit, unitSystem, opts?)` | A base-unit number as text in a display unit: `formatUnit(36, 'ft', IMPERIAL_INCHES)` is `'3ft'`. `places` (2), `suffix` (true), `pad` (false). |
| `unitScale(unitSystem, unit)` | One unit's scale, the shorthand widened and the offset defaulted. The unit may be named in any spelling the catalog knows. Throws if the system does not carry it. |
| `entryScale(entry)` | The same for one entry. |
| `convertUnitValue(value, from, to)` | A number carried from one scale to another, as `resolveUnit` carries one to base: `from` and `to` are what `unitScale` or `entryScale` answers. |
| `systemNameOf(unitSystem, unit)` | The name the system carries a unit under: `ft` for `foot` in `IMPERIAL_INCHES`. `undefined` where it does not carry it. |
| `resolveAxes(v, units?)`, `formatAxes(base, display, units, opts?)`, `axisUnits(units, axis)` | The same on a plane whose axes may measure different things: `PlaneUnits` is one system or `{ x, y }`. |

### Expressions

`parseUnitExpr(text, unitSystem?)` parses arithmetic over unit-tagged numbers into a `UnitExpr`, plain
data that resolves against whatever context it is handed, so a stored `50% + 2ft` follows a parent that
resizes. `resolveUnitExpr(expr, ctx?)` answers its value in base units; `ctx` is `{ unitSystem?,
percentOf? }`.

- **Grammar.** `+ - * /` (also `− × ÷`), parentheses, and adjacent terms read as one compound value
  (`5ft 3in`). A fraction written straight onto its unit is one measure: `3/4in` is 0.75in, and `5 1/2in`
  is a mixed number. With spaces, `3 / 4in` divides.
- **A comma between digits throws.** The decimal point is `.`.
- **A bare number** beside `+` or `-` is base units, and beside `*` or `/` a scalar.
- **What throws on resolve.** A product of two measures, a scalar over a measure, a division by zero, a
  `%` term with no `percentOf`, and a result past the range of a number.

### The catalog

The unit catalog says everything a unit's name decides apart from conversion: its symbol, a compact form,
the aliases that read as it, its spoken names, and whether its glyph attaches to the number.

| Function | What it does |
|---|---|
| `registerUnit(def)` | Adds a unit, or replaces one: every name, symbol, and alias it gives now finds it. Returns a function that takes it back out. |
| `catalogUnit(text)` | The `CatalogUnit` that text names, by name, a form's text, or an alias. Case counts: `m` is not `M`. |
| `catalogUnits()` | Every unit, the built-ins in their order and then the rest as first registered. |
| `unitSymbol(text, options?)` | How the unit is written, as a `UnitForm`: `text`, `attaches`, `raised`, and `aliases`. `compact` asks for the short form. A form whose text now finds another unit gives way to the unit's other form, then its name. Unknown text is written as given and does not attach. |
| `unitSpellings(text)` | Every text written for the unit, its name aside, less any that now finds another unit. |
| `withUnit(number, text, options?)` | Number text followed by the unit, spaced when asked unless the form attaches. |
| `speakUnit(value, name, locale, options?)` | A value in a unit read aloud: through `Intl` where the catalog gives an `Intl` name, else the number and the unit's singular or plural name, else its symbol. |
| `unitRegistry` | The catalog's `Reflection`, keyed by every text a unit is found by. |

A `CatalogUnit` has `name`, `symbol`, and optionally `compact`, `intl`, `spoken`, and `css`.

### Scopes

A `UnitScope` nests one unit system in another: a sub-assembly drawn in millimeters inside a scene
measured in inches.

| Field | Default | Meaning |
|---|---|---|
| `system` | | The `UnitSystem` values inside are read against. |
| `scale` | `1` | What one of this scope's base units is worth in the enclosing scope's base units. |
| `drawnAt` | `1` | How large the scope's frame is drawn in the enclosing one. It declares a magnification that something else draws, so a length measured on screen can be divided back to its true size. |

A chain of scopes runs outermost first.

| Function | What it answers |
|---|---|
| `resolveScoped(v, scopes)` | A position `v` resolved against the innermost scope's system, in the outermost scope's base units, every offset added. A unit the innermost system lacks is an error. |
| `resolveScopedLength(v, scopes)` | The same for a width, a spacing, or any other length: no offset added. |
| `formatScoped(rootBase, displayUnit, scopes, opts?)` | An outermost-scope measure as text in a unit of the innermost scope. |
| `toRoot(base, scopes)`, `fromRoot(rootBase, scopes)` | A position carried out to the outermost scope, and back. |
| `lengthInRoot(scopes)` | What one innermost base unit of length is worth at the root: every factor multiplied, with no offset. |
| `magnificationOf(scopes)` | Every `drawnAt` multiplied. |
| `scopesOf(id, root, tree)` | The scopes enclosing a node of any tree, read through a `ScopeTree` (`parentOf`, `scopeOf`, `inclusive?`). A node's own scope covers its children and not itself, unless `inclusive`. |

`scaleBar(opts)` picks the longest round length that fits a width on screen, in the frame a chain of
scopes names, and answers a `ScaleBar`: `length`, `px`, `label`, `unit`, `places` (the most decimal places the
label takes: 3, or as many as a length the caller gives is written with), and `magnification`. Its options
are `pxPerUnit`, `scopes`, `maxPx` (140), `lengths` (default 1, 2, and 5 of every decade of every unit the
innermost system carries), and `locale`.

## Ranges and vectors

| Function | What it does |
|---|---|
| `presentRange(from, to, fallback?, options?)` | A range as a `Presentation`. A unit or percent sign both ends share is written once, after the second: `2–5ft`. `separator` defaults to an en dash, and `spokenSeparator` to ` to `. |
| `presentVector(members, fallback?, options?)` | A vector as a `Presentation`. `separator` defaults to `, `, and `labels` names each member by position. |
| `rangeParts`, `vectorParts` | The same as one run of `Part[]`. |

## Bands

A band list covers `[min, max]` exactly: N bands, N−1 interior seams, no gaps, and no overlaps. A
`Band<T, F>` is `{ from, data, locked? }`; `from` may be a tagged quantity. Every function preserves the
partition, and each returns the array it was given when the edit would change nothing, so a caller can
skip a callback with `===`.

| Function | What it does |
|---|---|
| `normalizeBands(value, min, max)` | Fits the bands to a range: the first starts at `min`, and a seam outside the range goes to its nearest end. |
| `bandBounds(bands, index, min, max)` | `[from, to]` of one band. |
| `bandIndexAt(bands, value, min, max)` | The band holding a value. A value on a seam belongs to the band after it; `NaN` gets −1. |
| `withSeams(bands, seams, min, max)` | The bands with every seam moved, each held between the seam before it and `max`. A list that is not one number per seam moves nothing. |
| `splitBands(bands, at, min, max, makeData)` | Splits the band containing `at`. A position already on a seam or an end splits nothing. |
| `mergeBand(bands, index)` | Merges a band into its left neighbor, which keeps its payload. The first band cannot be merged away. |
| `toggleLock(bands, index)` | Flips a band's lock, which holds its drawn length when the whole range is rescaled. |
| `edgeReach(edges, locked, edge, limits?, minSpan?)` | How far one end of the range can travel with the other held. |
| `scaleEdges(edges, locked, edge, to, limits?, minSpan?)` | The band edges after moving one end. Locked bands keep their length and the rest share what is left. `null` when the range would collapse to a point. |

## Stepping a value

| Function | What it does |
|---|---|
| `snapToStep(n, step, origin = 0)` | `n` at the nearest multiple of `step` counted from `origin`, written with the decimals they carry, so three steps of `0.1` land on `0.3`. |
| `spinKey(key, from, bounds)` | The value a spin-button key moves to, or `null` for a key that does not spin: the arrows by a step, Page Up and Page Down by `COARSE_STEPS` (10), and Home and End to a bound. |
| `canSpin(key, from, bounds)` | Whether the key spins the value anywhere. False at the bound it heads for. |
| `clampToBounds(n, bounds)` | `n` held within the bounds, except an infinity an endless end stands for. |
| `arrowMove(key, shift)` | The steps an arrow key asks for on a plane, as `{ dx, dy }` with `dy` positive toward ArrowDown. |
| `endlessTrack(min, max, step, endless)` | A slider's track with a stop for infinity added beyond each endless end, as an `EndlessTrack`: `min`, `max`, `toTrack`, `fromTrack`. |
| `endlessAt(endless, sign)`, `endlessAllows(endless, n)` | Whether an end is endless, and whether an infinity is an allowed value. |

`SpinBounds` is `{ step, min?, max?, endless? }`, and `Endless` is `'min'`, `'max'`, or `'both'`: which
ends of a range stand for infinity.

## Read from

`packages/quantity/src/index.ts`, `quantity.ts`, `kind.ts`, `view.ts`, `cssUnits.ts`, and the exported
signatures and doc comments of `present.ts`, `tones.ts`, `infinity.ts`, `bands.ts`, `nextChange.ts`,
`catalog.ts`, `places.ts`, `fieldLocale.ts`, `localized.ts`, `number.ts`, `units.ts`, `unitExpr.ts`,
`scaleBar.ts`, `scope.ts`, `composite.ts`, `spin.ts`, `endless.ts`, and `kinds/*.ts`; and the package's
`README.md` for the shown forms in the displays table (2026-12-12).

Not yet covered here, and still to be read from the source: the built-in catalog's unit list, each kind's
parsing grammar in full, and `instant`'s time-zone and calendar handling (`kinds/instantZone.ts`,
`kinds/instantLocalized.ts`, `kinds/instantShape.ts`, `kinds/instantCalendar.ts`).
