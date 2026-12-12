# @weasel-js/quantity

## 2.1.0

### Minor Changes

- 053cdee: `lengthInRoot(scopes)` is exported from `@weasel-js/quantity`: what one innermost base unit of length is worth in the outermost scope's base units, with no scope's offset. A grid spacing written inside a scope whose `scale` carries an offset no longer picks up that offset, and rulers and scoped pref units read lengths through it too.
  
  <!-- entry: new api -->
- 6c93143: The band-list model `BandEditor` edits is exported from `@weasel-js/quantity`: `Band`, `bandBounds`, `splitBands`, `mergeBand`, `scaleEdges` and the rest.
  
  A new `bandIndexAt(bands, value, min, max)` gives the band a value falls in. `BandEditor` reads the model from
  there, and `@weasel-js/ui/components/BandEditor` still exports the `Band` type.
  
  <!-- entry: api -->
- b779df7: `CSS_LENGTH_UNITS` is CSS's absolute length units in px, at 96 to the inch, as a unit table.
  
  Pass it as a length field's `accepts`, or as a `UnitSystem`'s `units` with `base: 'px'`, to read typed lengths the way a browser does.
  
  <!-- entry: api -->
- 1191132: An `instant` display kind writes a point in time as a date and time, such as `Nov 26, 2026, 2:32 PM`, `14:32` or `2026-11-26 14:32`.
  
  A time is an offset from an origin, so its value lives in `duration`'s value space: seconds from `origin` (default the Unix epoch), or the time unit it is tagged with, so `tag(Date.now(), instant(), 'ms')` works. An instant plus a duration is plain arithmetic. `fields` takes `Intl.DateTimeFormat` options, `iso` writes ISO 8601 to the `'date'`, `'minute'` or `'second'`, and `timeZone` defaults to the viewer's. Typed text reads back through `Date.parse`.
  
  <!-- entry: rank=5 new api -->
- 1191132: `nextChangeFor(q, rate)` says how long until a moving value's text next changes, so a live readout can sleep until then.
  
  The answer is in the unit of time `rate` is per: `nextChangeFor(tag(12.2, duration()), 1)` is `0.3`, when `0:12` turns `0:13`. A negative rate counts down, and a rate of 0 never changes. A display kind can answer for itself through a new optional `DisplayKind.nextChange`; one without it is searched through its own `format`.
  
  <!-- entry: rank=5 new api -->
- 6c93143: `rarityTones()` is a ready tone ramp of common, uncommon, rare, epic and legendary, the top tenth of `[0, 1]` legendary.
  
  Pass `rarityTones([min, max])` to lay it over another range.
  
  <!-- entry: api -->
- 1191132: A `relative` display kind writes a time against now, such as `3 min. ago` or `in 2 hr.`, through `Intl.RelativeTimeFormat`.
  
  Its value is the time's offset from now, in seconds or the tagged time unit, negative for the past. It counts in the largest unit whose count stays under its threshold (default 60 s, 60 min, 24 h, 7 d, 5 wk, 12 mo; override with `thresholds`), truncated. `smallest`, `style` and `numeric` are options. It answers `nextChange` exactly, so a live readout of it wakes once a minute under an hour, then once an hour.
  
  <!-- entry: rank=5 new api -->
- cc40cf2: `QuantityText` takes `hang`, which sets a sign that attaches to the number (`%`, `°`, `″`) past the end of its box, out of flow, so nothing laid out around a changing readout moves for the sign. `percent()` takes `fixed`, which shows its `places` decimals always, trailing zeros included.
  
  <!-- entry: new api -->
- 6c93143: Tones blend between neighboring stops' colors in OKLab with `blend: true`.
  
  The tone's name and index stay those of the stop at or below the value. A pair whose colors don't parse, such
  as `var(--accent)`, steps instead and warns once.
  
  <!-- entry: new api -->
- 6c93143: Any display can color its value by the band the value falls in, with `withTones(display, tones)`.
  
  `tones.stops` is a band list of `{ color, name? }`; set `over: [min, max]` to place the stops as fractions of a
  range. `present()` reports `tone: { color, name?, index }`, the HTML's `<data>` gets `data-tone` (no inline
  style), and the spoken text ends with the tone's name unless `speak: false`. Text and parsing are unchanged.
  `toneAt(tones, value)`, `toneOf(q)` and `QuantityView.tone` answer the tone on its own.
  
  ```ts
  present(0.93, withTones(percent(), rarityTones())).spoken // '93 percent, legendary'
  ```
  
  <!-- entry: rank=10 new api -->
- 96829bd: `parseUnitExpr` takes an optional unit system, and `resolveUnitExpr` passes its own, so a unit named with a `/` or a digit (`km/h`, `m2`) reads as one unit in an expression, as it does in `resolveUnit`.
  
  <!-- entry: fix -->
- 6e41119: `retag` types its result with a literal value widened to `number`, so `retag(1 as const, 2)` is no longer typed `1`.
  
  The new `Retagged<Q>` names that result: `Q` itself where its value is any number. Code generic over a quantity type that expected `retag` to return `Q` takes `Retagged<Q>` instead, as `QuantityView.with` and `BandEditor`'s callbacks now do.
  
  <!-- entry: fix api -->
- d4df8c5: `spokenSign` takes an optional locale and speaks the minus sign in its language where it knows the word, for text `Intl` wrote in that language.
  
  <!-- entry: api -->

### Patch Changes

- c548ce2: `scaleEdges` keeps every seam finite when it rescales a range near the largest number.
  
  <!-- entry: fix -->
- 0d047f2: `scaleEdges` never gives a band a negative length: a collapsed band at the moved end stays collapsed.
  
  <!-- entry: fix -->
- 31a3d8b: `edgeReach` and `scaleEdges` take a band past the end of a short lock list as unlocked, so the range still resizes.
  
  <!-- entry: fix -->
- 290f25d: `scaleEdges` moves an end to where it was asked even when the range's new length rounds to its old one.
  
  <!-- entry: fix -->
- 6452970: `normalizeBands` and `withSeams` return the band list they were given when nothing changes, so an `===` check skips the callback.
  
  <!-- entry: fix -->
- fe1bbf6: `registerUnit` copies the aliases and spoken names it is given, so changing those arrays afterward changes nothing.
  
  <!-- entry: fix -->
- 5c2ce58: A numeric preference in millimeters, centimeters, or inches is written to CSS with its unit (`2cm`), not as a bare number.
  
  <!-- entry: fix -->
- 621d6c9: `catalogUnits` lists registered units in the order their names were first registered, whatever their aliases.
  
  <!-- entry: fix -->
- 46c1467: A `compact` readout past 999T writes three figures with an exponent (`1.00e15`) instead of growing `1,000T`. `parseNumber` reads it back, and `formatCompact` does the same.
  
  <!-- entry: fix -->
- 3c4bc97: `formatCompact` writes a negative abbreviated amount with the locale's own sign, keeping the Arabic Letter Mark `ar-EG` puts before its minus.
  
  <!-- entry: fix -->
- d0c5a1a: `parseNumber` reads a compound amount whose term ends its number in a decimal point, such as `5.ft 3in`, as it reads `5.ft` alone.
  
  <!-- entry: fix -->
- 285a0ac: `parseNumber` reads a compound amount whose unit names hold digits, such as `2m2 3cm2`.
  
  <!-- entry: fix -->
- ac0af96: A currency field reads a magnitude suffix typed after a space, so `$2.5 M` is 2,500,000 as `$2.5M` is.
  
  <!-- entry: fix -->
- e517eed: A currency field reads an unfinished exponent such as `$1e-` as unreadable, and takes a minus sign only from before the amount.
  
  <!-- entry: fix -->
- e5d583a: `endlessTrack`'s `fromTrack` reads a position exactly halfway to an infinity stop as infinity when the halfway point is a decimal such as `0.15`.
  
  <!-- entry: fix -->
- e306828: `fieldLocale` checks a locale again once a display kind is registered or released.
  
  <!-- entry: fix -->
- 704c0c8: Minus infinity as `Intl` writes it in `ar-EG`, with a bidi mark before the minus sign, reads back as minus infinity.
  
  <!-- entry: fix -->
- 0afaadf: Typed text that is one sign's infinity word exactly reads as that sign, even where the other sign's word matches it loosely.
  
  <!-- entry: fix -->
- 0ecdd5b: An infinity word with spaces around it, such as `withInfinity(decimal(), ' never ')`, reads back as infinity from the text it shows.
  
  <!-- entry: fix -->
- 8b3fb93: An `iso` instant writes 1 BC as year `0000` and pads years to four digits. Years before 0 or past 9999 take a sign and six digits (`-000044`), as `Date#toISOString` writes them.
  
  <!-- entry: fix -->
- f7416f9: An `instant` tagged `ms` shows the exact millisecond it names. A fractional-second field could read one millisecond early.
  
  <!-- entry: fix -->
- 616974e: An `instant` display of a time further from 1970 than a `Date` reaches (about 275,000 years) shows its number instead of throwing a `RangeError`.
  
  <!-- entry: fix -->
- be21bde: An `instant` display reads back the text it writes, in its locale's form and its own time zone. `26/11/2026` reads in `en-GB`, and a wall time reads in the display's `timeZone` rather than the runtime's; ISO text with an offset or `Z` still reads at that offset.
  
  <!-- entry: fix -->
- 4bddb6a: `intlParts` keeps a scientific or engineering exponent in the number's `number` part, so styling the number styles all of it.
  
  <!-- entry: fix -->
- 81a83a1: `nextChangeFor` and `displayKindOf` take a value with no display to the registered `decimal` kind, so a replacement decimal kind's `nextChange` is asked about a bare value it shows.
  
  <!-- entry: fix -->
- b2da06e: `numberPart` and `formatNumber` write the real minus sign after a currency symbol too, as in `nl-NL`'s `€ −12,00`.
  
  <!-- entry: fix -->
- b97f636: `parseNumber` reads grouped numbers in a numbering system whose digits lie outside the Basic Multilingual Plane, such as `en-US-u-nu-mathbold`.
  
  <!-- entry: fix -->
- 476e28f: `parseNumber` reads a locale's own digits grouped with English separators, such as `١,٢٣٤.٥` in `ar-EG`.
  
  <!-- entry: fix -->
- 2bdceae: The `parseNumber` reference says it reads finite decimals only. `0x10`, `0b11`, `Infinity`, and `1e400`, which `parseSignedNumber` accepts, are NaN to it.
  
  <!-- entry: fix -->
- 5ba1220: `parseNumber` converts through a unit whose factor is so small its reciprocal overflows, rather than reading every amount in it as 0.
  
  <!-- entry: fix -->
- 595b4b3: `parseNumber` and unit conversions accept a unit's catalog name wherever the unit is accepted, so `2foot` reads as `2ft` does.
  
  <!-- entry: fix -->
- b9b9dfb: A unit's spoken name is plural for an amount whose fourth or later decimal place shows: `1.0001 points`, not `1.0001 point`.
  
  <!-- entry: fix -->
- 1191132: A `duration` reads a value tagged with a time unit in that unit: `tag(90_000, duration(), 'ms')` shows `1:30`.
  
  <!-- entry: fix -->
- cc32dcd: `formatScoped` on an empty scope list throws a message saying so, as `scaleBar` does, rather than a `TypeError`.
  
  <!-- entry: fix -->
- 7d31830: `formatUnit` (and `formatScoped`, `formatAxes`) rounds a decimal half away from zero as written, as the `unit` display does: `1.005mm` at two places is `1.01mm`, where it read `1mm`.
  
  <!-- entry: fix -->
- f16d8f5: `formatUnit`, and `formatScoped` and `formatAxes` through it, writes an infinity as `∞` or `-∞` with no unit rather than `Infinityin`, and throws a `formatUnit:` RangeError for a `places` that is not a whole number from 0 to 100 rather than writing `NaNin` or throwing `toFixed`'s bare one.
  
  <!-- entry: rank=-5 fix -->
- cdc4940: `formatUnit` writes a large finite value at many places in exponent form, `1e+210px`, rather than `Infinitypx`.
  
  <!-- entry: fix -->
- 910e1df: A `tones` ramp whose `over` range has zero width gives NaN no tone, as every other ramp does.
  
  <!-- entry: fix -->
- 8e20368: A scale bar's default length stays within `maxPx` when a length fits exactly, rather than rounding a hair past it.
  
  <!-- entry: fix -->
- a341702: `scaleBar` labels a length passed in `lengths` with every place it is written with (`0.0625in`, not `0.063in`), and labels a large whole count of a unit whose factor is inexact in binary in that unit (`500cm` in a point-based system, not `196.85in`).
  
  <!-- entry: rank=-5 fix -->
- 4e31b07: A scale bar measures a length given in a unit with an offset as a span, by the unit's factor alone: ten degrees Celsius is a ten-kelvin bar.
  
  <!-- entry: fix -->
- db7d8b3: `scaleBar` measures a scope by its factors alone, so a scope whose offset is large (1e16) no longer reads every length as zero pixels.
  
  <!-- entry: fix -->
- e2e1f08: `scopesOf` throws on a parent chain that loops, rather than walking it forever.
  
  <!-- entry: fix -->
- b3ea49b: `snapToStep` keeps a value on a step finer than twenty decimal places, where it used to round it to 0.
  
  <!-- entry: fix -->
- 7b1cc95: `snapToStep` leaves a finite value as it is where counting its steps would overflow, so `snapToStep(1e308, 0.1)` is `1e308` rather than `Infinity`.
  
  <!-- entry: fix -->
- da80f9c: `snapToStep` rounds to the nearer step when the origin carries many decimal places. `snapToStep(10.5, 1, 1e-15)` lands on the tenth step, not the eleventh.
  
  <!-- entry: fix -->
- 1202cc6: `snapToStep` counts from 0 when its origin is an infinite bound rather than returning NaN, and `spinKey` steps a value carrying float noise (`0.1 + 0.2`) onto the step grid and adds a step finer than twenty places rather than rounding the sum to 0.
  
  <!-- entry: rank=-5 fix -->
- 81cd8a4: `spinKey` brings a value already past a bound back to that bound first: ArrowDown from 10.5 under a `max` of 10 gives 10, endless bound or not.
  
  <!-- entry: fix -->
- e542335: A value exactly on a stop of a tone ramp placed `over` a range takes that stop's color and name, such as 0.3 over `[0.1, 0.5]` at a stop of `0.5`.
  
  <!-- entry: fix visual -->
- 2bae56a: A blended tone ramp whose first stop starts at `-Infinity` gives values in that band the first stop's color, not a garbage color from a NaN blend.
  
  <!-- entry: rank=-5 fix -->
- f36b246: A tone ramp placed `over` a range with an infinite end tones every value. An infinite end takes its end's tone, and a finite value takes the finite end's.
  
  <!-- entry: fix visual -->
- 9447ff0: `parseUnitExpr` reads `4/2e3`, written without spaces, as four divided by 2000, as it reads `4 / 2e3`.
  
  <!-- entry: fix -->
- 83f84a2: `parseUnitExpr` reads a system's unit named like an exponent as that unit. `1E3` in a system with a unit named `E3` is one `E3`, not 1000.
  
  <!-- entry: fix -->
- 78abb06: `parseUnitExpr` throws on a fraction whose denominator is past the range of a number, rather than reading the fraction as zero.
  
  <!-- entry: fix -->
- 9917583: `parseUnitExpr` reads a fraction written onto a unit whose name starts with an operator. `1/2/min`, in a system carrying `/min`, is half of one.
  
  <!-- entry: fix -->
- ff28f05: `resolveUnitExpr` throws on a stored expression that contains itself through a left operand, rather than growing until memory runs out.
  
  <!-- entry: fix -->
- e337b45: `parseUnitExpr` reads a number as `parseNumber` does, so `5.ft` and `1e3mm` parse, and `resolveUnitExpr` throws its nesting error on a stored expression nested past 1000 levels rather than overflowing the stack.
  
  <!-- entry: rank=-5 fix -->
- 58028ea: `resolveUnitExpr` throws when any step of an expression is past the range of a number, so `1e308 / (1e308 * 10)` no longer resolves to 0.
  
  <!-- entry: fix -->
- 956f3fa: A unit named in a spelling the catalog knows (`′` for `ft`, `″` for `in`) resolves everywhere a unit is looked up — `resolveUnit`, `formatUnit`, `resolveScoped`, `QuantityView.to` — as it already did inside a unit expression.
  
  <!-- entry: fix -->
- d5336a6: `QuantityView.to` keeps every amount's tone when the target unit runs the other way from the source, as a unit with a negative factor does.
  
  <!-- entry: fix visual -->
- c8e6c24: `QuantityView.to` keeps a unit display's spoken names when the target is another spelling of the same unit, such as `″` for `in`.
  
  <!-- entry: fix -->
- 4fb88ff: `QuantityView.to` converts to the same offset unit exactly (`0.1degC` stays `0.1`), and a converted `unit` display whose `accepts` named its old unit accepts the new one too, so its own text reads back through `parse`.
  
  <!-- entry: rank=-5 fix -->
- e744e61: `QuantityView.to` converts from the unit the value is shown in: a `unit` display's own unit, else its tag's. `qty(3, unit('ft')).to('mm', sys)` is 914.4, where it read 3 as base units.
  
  <!-- entry: fix -->
- baeddbd: `QuantityView.to` drops a `unit` display's `spoken` names when the unit changes, so `25.4mm` is no longer spoken "25.4 inches".
  
  <!-- entry: fix -->
- f2b7a6a: `QuantityView.to` rescales a display's `tones` into the new unit, the stops or the `over` range they are placed in, so 20°C shown in °F keeps the tone it had.
  
  <!-- entry: fix -->
- 4be4131: A range whose ends close with a delimiter after their unit, such as `(2 m)–(5 m)`, keeps it on both ends.
  
  <!-- entry: fix -->
- 3079ea4: A positive range in scientific notation under a locale with its own digits, such as `ar-EG`, joins its ends with the unspaced dash.
  
  <!-- entry: fix -->
- 75cb1f5: A range writes a unit once only when both ends measure the same thing: two meters to five minutes reads `2m–5m`, not `2–5m`.
  
  <!-- entry: fix -->
- b09b4ad: A live `relative` readout with `numeric: 'auto'` sleeps through `now` to its next real change. It used to wake at now itself, where the text stays `now`.
  
  <!-- entry: fix -->
- 0ae884f: A live `relative` readout with a fractional threshold (`{ second: 1.5 }`) redraws when its text changes, not up to a unit later.
  
  <!-- entry: fix -->
- fedd01b: A live `relative` readout wakes when a smaller unit takes over again, whatever the thresholds. With `{ second: 120, minute: 1 }` it woke a minute late.
  
  <!-- entry: fix -->
- 5fbb30f: A live `relative` readout at exactly now, counting into the past, wakes at once. `in 0 min.` turns `0 min. ago` on the next step, and it used to sleep a whole unit.
  
  <!-- entry: fix -->
- 8b78157: `scaleBar` and `ScaleBar` throw a `RangeError` for an empty `lengths` instead of drawing a bar labeled NaN. Leave `lengths` out for the default lengths.
  
  <!-- entry: fix -->
- 5a449cb: `searchedChange` finds a change near the top of the number range. It answered the far end of its search, or Infinity; `nextChangeFor` on a kind without its own `nextChange` is fixed with it.
  
  <!-- entry: fix -->
- cc9177b: The `searchedChange` and `nextChangeFor` reference says the search misses text that changes and changes back. A display kind whose text can return to an earlier text should give its own `nextChange`.
  
  <!-- entry: fix -->
- 1496de1: `searchedChange` returns for text that changes at the first step past zero, where it could loop forever. So does `nextChangeFor` on a display kind without its own `nextChange`.
  
  <!-- entry: fix -->
- c3f4933: `parseUnitExpr` and `resolveUnitExpr` read a fraction written straight onto its unit as one measure: `3/4in` is 0.75 in, and `5 1/2in` a mixed number. With spaces, `3 / 4in` still divides. A comma between digits (`1,5cm`) now throws an error saying to write the decimal point as `.`, in place of "unknown unit ','".
  
  <!-- entry: fix -->
- 6fd967f: `parseNumber` matches the longest unit name in any case before a shorter one in exact case, so `2Cm` reads as 2 centimeters rather than failing on `2C` meters.
  
  <!-- entry: fix -->
- dd7e02e: A value whose display kind is not registered shows as a default `decimal`, without the missing kind's options. Options such as `places: 'auto'` made `present`, `partsOf`, and `parseAs` throw; `infinity` and `tones` still apply.
  
  <!-- entry: fix -->
- 5b28246: A value tagged with a display kind the app does not have shows through the app's registered `decimal` replacement, as an untagged value does, rather than the built-in decimal.
  
  <!-- entry: fix -->
- Updated dependencies [235725e]
- Updated dependencies [6a0b9fb]
- Updated dependencies [9e13b92]
- Updated dependencies [dea21a1]
- Updated dependencies [c553274]
- Updated dependencies [b4fe694]
- Updated dependencies [8223ddb]
- Updated dependencies [c0e1cfd]
- Updated dependencies [003e22f]
- Updated dependencies [c0e1cfd]
- Updated dependencies [052fab1]
- Updated dependencies [46da93d]
- Updated dependencies [4ccd4a5]
- Updated dependencies [44d50d2]
- Updated dependencies [ec9c64d]
- Updated dependencies [45213e3]
- Updated dependencies [5b150cd]
- Updated dependencies [5afa705]
- Updated dependencies [d7c52a8]
- Updated dependencies [c1d60f2]
- Updated dependencies [b5ba2e2]
- Updated dependencies [bd76124]
- Updated dependencies [9d8269b]
- Updated dependencies [4917835]
- Updated dependencies [e059bbf]
- Updated dependencies [4a7fc10]
- Updated dependencies [1c51903]
- Updated dependencies [1c51903]
- Updated dependencies [3efeb7f]
- Updated dependencies [6b5abc0]
- Updated dependencies [43d0401]
- Updated dependencies [08efae5]
- Updated dependencies [f76fb30]
- Updated dependencies [53e2f67]
- Updated dependencies [19b3165]
- Updated dependencies [56203c4]
- Updated dependencies [ba42c92]
- Updated dependencies [7ed67ce]
- Updated dependencies [4b5e5f8]
- Updated dependencies [130cf9f]
- Updated dependencies [a5daff9]
- Updated dependencies [5fedfa6]
- Updated dependencies [28d1e48]
- Updated dependencies [b4b8a8c]
- Updated dependencies [b6bfd02]
- Updated dependencies [bee2a8d]
- Updated dependencies [1764394]
- Updated dependencies [3e8ec2e]
- Updated dependencies [d8b07af]
- Updated dependencies [da389a7]
- Updated dependencies [461c521]
- Updated dependencies [c6fba43]
- Updated dependencies [f06144c]
- Updated dependencies [6fa569f]
- Updated dependencies [9396678]
- Updated dependencies [9be7c08]
- Updated dependencies [ae3be06]
- Updated dependencies [5b98948]
- Updated dependencies [be089d3]
- Updated dependencies [e9d713f]
- Updated dependencies [de074ec]
- Updated dependencies [33a1476]
- Updated dependencies [b01dabf]
- Updated dependencies [5829b22]
- Updated dependencies [9a35b0f]
- Updated dependencies [0ac2d74]
- Updated dependencies [ea41cab]
- Updated dependencies [a109a56]
- Updated dependencies [3a680c5]
- Updated dependencies [a2ba849]
- Updated dependencies [62f9a26]
- Updated dependencies [71d675e]
- Updated dependencies [9c9a951]
- Updated dependencies [36733f3]
- Updated dependencies [157f8a1]
- Updated dependencies [c161f4a]
- Updated dependencies [c03815c]
- Updated dependencies [0bbc3ab]
- Updated dependencies [2b489d7]
- Updated dependencies [91f9faf]
- Updated dependencies [071ee87]
- Updated dependencies [796cb56]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [6f83f7b]
- Updated dependencies [c2badc3]
- Updated dependencies [235ff32]
- Updated dependencies [a587725]
- Updated dependencies [c01741c]
- Updated dependencies [f70f267]
- Updated dependencies [e03b4a1]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [cb6d84c]
- Updated dependencies [b373545]
- Updated dependencies [75756cb]
- Updated dependencies [d5ec4f4]
- Updated dependencies [4ea0095]
- Updated dependencies [36cf150]
- Updated dependencies [6a2f6a7]
- Updated dependencies [a00865d]
- Updated dependencies [f5e8d80]
- Updated dependencies [cc788d9]
- Updated dependencies [22ee757]
- Updated dependencies [16c4db0]
- Updated dependencies [9a50754]
- Updated dependencies [0df3c3e]
- Updated dependencies [c70de5b]
- Updated dependencies [630b687]
- Updated dependencies [4190321]
- Updated dependencies [d75322b]
- Updated dependencies [365bd98]
- Updated dependencies [132d279]
- Updated dependencies [cb9e363]
- Updated dependencies [12edc09]
- Updated dependencies [0c6c5eb]
- Updated dependencies [593bcce]
- Updated dependencies [4ff3e21]
- Updated dependencies [6e58790]
- Updated dependencies [9151c78]
- Updated dependencies [ce220be]
- Updated dependencies [f11afe8]
- Updated dependencies [0330c79]
- Updated dependencies [89bd000]
- Updated dependencies [a422b8c]
- Updated dependencies [80cb16d]
- Updated dependencies [d269522]
- Updated dependencies [d742380]
- Updated dependencies [3419d10]
- Updated dependencies [9122e16]
- Updated dependencies [20fae43]
- Updated dependencies [d9f7690]
- Updated dependencies [90ae00b]
- Updated dependencies [d9b49c7]
- Updated dependencies [97009f1]
- Updated dependencies [97009f1]
- Updated dependencies [e20575a]
- Updated dependencies [3a2f55b]
- Updated dependencies [dd5cc9b]
- Updated dependencies [48c7907]
- Updated dependencies [fb2ce02]
- Updated dependencies [17af6d8]
- Updated dependencies [62c9b15]
- Updated dependencies [b3167a4]
- Updated dependencies [c6fd713]
- Updated dependencies [f2cc6e3]
- Updated dependencies [ea9cd5c]
- Updated dependencies [2e79549]
- Updated dependencies [8ccfc20]
- Updated dependencies [40548d2]
- Updated dependencies [d3d177e]
- Updated dependencies [47c7e5f]
- Updated dependencies [7951359]
- Updated dependencies [98b9e27]
- Updated dependencies [abd6b63]
- Updated dependencies [6ffedb8]
- Updated dependencies [7a13a3c]
- Updated dependencies [9aa5310]
- Updated dependencies [874ca3e]
- Updated dependencies [97009f1]
- Updated dependencies [4ddd970]
- Updated dependencies [2cbe717]
- Updated dependencies [6007b07]
- Updated dependencies [0a81c70]
- Updated dependencies [ef76a81]
- Updated dependencies [6a0e8ae]
- Updated dependencies [6f83f7b]
- Updated dependencies [80aa39b]
- Updated dependencies [585e046]
- Updated dependencies [1b31300]
- Updated dependencies [893ce2b]
- Updated dependencies [5b1e243]
- Updated dependencies [17af6d8]
- Updated dependencies [5f4e454]
- Updated dependencies [788050d]
- Updated dependencies [f91fb61]
- Updated dependencies [90080b7]
- Updated dependencies [df40058]
- Updated dependencies [9599b26]
- Updated dependencies [7ee1344]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [60c9b36]
- Updated dependencies [8987fc4]
- Updated dependencies [08971c3]
- Updated dependencies [6dec085]
- Updated dependencies [ce220be]
- Updated dependencies [93015b5]
- Updated dependencies [4d7167b]
- Updated dependencies [c2a38a8]
- Updated dependencies [37770de]
- Updated dependencies [abf0f92]
- Updated dependencies [9dc487b]
- Updated dependencies [b6faff4]
- Updated dependencies [5bbf9d0]
- Updated dependencies [946756f]
- Updated dependencies [a3d393a]
- Updated dependencies [8dd4da4]
- Updated dependencies [41914d5]
- Updated dependencies [7af0a0c]
- Updated dependencies [d269522]
- Updated dependencies [0639dd6]
- Updated dependencies [b15ae98]
- Updated dependencies [c424a2e]
- Updated dependencies [159efeb]
- Updated dependencies [0fc8159]
- Updated dependencies [839e36d]
- Updated dependencies [998a73a]
- Updated dependencies [575592b]
- Updated dependencies [579d213]
- Updated dependencies [19e93ae]
- Updated dependencies [f6f77a9]
- Updated dependencies [8daff61]
- Updated dependencies [a336b58]
- Updated dependencies [4b13bb9]
- Updated dependencies [395d783]
- Updated dependencies [bbb5adc]
- Updated dependencies [393cc0e]
- Updated dependencies [9684040]
- Updated dependencies [78da1db]
- Updated dependencies [e31536e]
- Updated dependencies [78da1db]
- Updated dependencies [5ada1f9]
- Updated dependencies [6dcdc06]
- Updated dependencies [8d428b1]
- Updated dependencies [92912e1]
- Updated dependencies [d16ac70]
- Updated dependencies [9e75cd0]
- Updated dependencies [f25cff4]
- Updated dependencies [3a7f4bf]
- Updated dependencies [aad3f67]
- Updated dependencies [c5ee7ad]
- Updated dependencies [80b332b]
- Updated dependencies [6e76552]
- Updated dependencies [167360d]
- Updated dependencies [c492462]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [a24b1a0]
- Updated dependencies [290a71a]
- Updated dependencies [76886ea]
- Updated dependencies [35a4a6b]
- Updated dependencies [c0d1f3c]
- Updated dependencies [65d59fa]
- Updated dependencies [20eb327]
- Updated dependencies [69ce603]
- Updated dependencies [86f1d48]
- Updated dependencies [f949136]
- Updated dependencies [3da9177]
- Updated dependencies [5d224da]
- Updated dependencies [00c4092]
- Updated dependencies [97bb952]
- Updated dependencies [d29661c]
- Updated dependencies [15acb02]
- Updated dependencies [29c5220]
- Updated dependencies [47d6c8d]
- Updated dependencies [7efe4b8]
- Updated dependencies [083a89c]
- Updated dependencies [1f3a9b7]
- Updated dependencies [083a89c]
- Updated dependencies [6314f2e]
- Updated dependencies [6259627]
- Updated dependencies [7f91ea7]
- Updated dependencies [cfe0930]
- Updated dependencies [18ad12d]
- Updated dependencies [4531393]
- Updated dependencies [91f5e5f]
- Updated dependencies [b1ecf8f]
- Updated dependencies [e05aee4]
- Updated dependencies [c15e413]
- Updated dependencies [1a44c2c]
- Updated dependencies [8e2970c]
- Updated dependencies [b3b10f0]
- Updated dependencies [d813eee]
- Updated dependencies [fe38ed1]
- Updated dependencies [5bbf26c]
- Updated dependencies [5cbbf01]
- Updated dependencies [46a1b48]
- Updated dependencies [968e030]
- Updated dependencies [9d6399f]
- Updated dependencies [d1dc4fb]
- Updated dependencies [3cc8485]
- Updated dependencies [f13efec]
- Updated dependencies [97eb15e]
- Updated dependencies [24f2bc1]
- Updated dependencies [e41bac6]
- Updated dependencies [78fc979]
- Updated dependencies [25cf048]
- Updated dependencies [324c853]
- Updated dependencies [a4bb652]
- Updated dependencies [1a6730a]
- Updated dependencies [64fc9f3]
- Updated dependencies [764ae04]
- Updated dependencies [554d124]
- Updated dependencies [13b7e27]
- Updated dependencies [b80dc7e]
- Updated dependencies [fbd6490]
- Updated dependencies [19d9dc3]
- Updated dependencies [bf54bff]
- Updated dependencies [925e9ec]
- Updated dependencies [4103d3b]
- Updated dependencies [7765377]
- Updated dependencies [e4e101c]
- Updated dependencies [fec3874]
- Updated dependencies [504790e]
- Updated dependencies [7ff4a16]
- Updated dependencies [6a15034]
- Updated dependencies [4117acf]
- Updated dependencies [6f16a8e]
- Updated dependencies [66f9cf3]
- Updated dependencies [66f9cf3]
- Updated dependencies [39e4911]
- Updated dependencies [2219e4c]
- Updated dependencies [963f80a]
- Updated dependencies [4e54d9f]
- Updated dependencies [a463da7]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [c95ec35]
- Updated dependencies [d6d27f0]
- Updated dependencies [9aeda6d]
- Updated dependencies [247b809]
- Updated dependencies [864aa4c]
- Updated dependencies [3e5c8b8]
- Updated dependencies [2793449]
- Updated dependencies [537cbea]
- Updated dependencies [1638775]
- Updated dependencies [5587230]
- Updated dependencies [9dae067]
- Updated dependencies [10fcf1f]
- Updated dependencies [989d863]
- Updated dependencies [b35b43b]
- Updated dependencies [7d85f6f]
- Updated dependencies [5138c12]
- Updated dependencies [47a2b8e]
- Updated dependencies [51936dd]
- Updated dependencies [313bad9]
- Updated dependencies [bc6125c]
- Updated dependencies [b9beb68]
- Updated dependencies [f1a31e9]
- Updated dependencies [115e03f]
- Updated dependencies [63de226]
- Updated dependencies [d602000]
- Updated dependencies [d602000]
- Updated dependencies [37a38cf]
- Updated dependencies [caeb61c]
- Updated dependencies [5df1c40]
- Updated dependencies [786cd8f]
- Updated dependencies [c2ec8fd]
- Updated dependencies [733c24a]
- Updated dependencies [1ad64bc]
- Updated dependencies [018275c]
- Updated dependencies [ddbbc6c]
- Updated dependencies [63622eb]
- Updated dependencies [e9af366]
- Updated dependencies [daa6512]
- Updated dependencies [25af366]
- Updated dependencies [541416e]
- Updated dependencies [dc5b60e]
- Updated dependencies [a313f54]
- Updated dependencies [61145eb]
- Updated dependencies [9d874bd]
- Updated dependencies [d30e065]
- Updated dependencies [a77fd24]
- Updated dependencies [cb66fe9]
- Updated dependencies [e516fc9]
- Updated dependencies [391c11a]
- Updated dependencies [391c11a]
- Updated dependencies [56f739d]
- Updated dependencies [2794d43]
- Updated dependencies [f6c97c9]
- Updated dependencies [54d4d2c]
- Updated dependencies [0b941b2]
- Updated dependencies [753effe]
- Updated dependencies [753effe]
- Updated dependencies [008fc88]
- Updated dependencies [dcc91d2]
- Updated dependencies [3adb100]
- Updated dependencies [e8ae8fa]
- Updated dependencies [c7d012f]
- Updated dependencies [94f83ea]
- Updated dependencies [2ef66a2]
- Updated dependencies [6332b27]
- Updated dependencies [104c24c]
- Updated dependencies [4db8edd]
- Updated dependencies [76b3a72]
- Updated dependencies [eb775f3]
- Updated dependencies [33c9250]
- Updated dependencies [99707ce]
- Updated dependencies [53c7ecf]
- Updated dependencies [40166c6]
- Updated dependencies [78f7748]
- Updated dependencies [429d8d3]
- Updated dependencies [c4d08dc]
- Updated dependencies [210db8e]
- Updated dependencies [1e86629]
- Updated dependencies [1138cd0]
- Updated dependencies [8d4393f]
- Updated dependencies [eae1ab6]
- Updated dependencies [715a221]
- Updated dependencies [8cf3980]
- Updated dependencies [2fb28c4]
- Updated dependencies [8d21ba8]
- Updated dependencies [cbfa354]
- Updated dependencies [38ce06e]
- Updated dependencies [97715e0]
- Updated dependencies [65b4f74]
- Updated dependencies [d12d728]
- Updated dependencies [7fc071c]
- Updated dependencies [e71c820]
- Updated dependencies [e71c820]
- Updated dependencies [78b7bc7]
- Updated dependencies [2fb5067]
- Updated dependencies [cbec47a]
- Updated dependencies [365c2b0]
- Updated dependencies [3fa1856]
- Updated dependencies [9d99f84]
- Updated dependencies [acd8114]
- Updated dependencies [cb1d041]
- Updated dependencies [2d1822f]
- Updated dependencies [1f7336d]
- Updated dependencies [f64200b]
- Updated dependencies [d52f8e7]
- Updated dependencies [9314f28]
- Updated dependencies [a26a66b]
  - @weasel-js/geom@2.1.0
  - @weasel-js/paint@2.1.0
  - @weasel-js/registry@2.1.0

## 2.0.0

### Major Changes

- e7d580b: `formatUnit`, `formatScoped` and `formatAxes` take their decimal places as `places`, as quantity's displays do; the option was `precision`.
  
  ```ts
  // before
  formatUnit(13, 'ft', IMPERIAL_INCHES, { precision: 3 });
  // after
  formatUnit(13, 'ft', IMPERIAL_INCHES, { places: 3 });
  ```
  
  <!-- entry: breaking api -->
- 586ca31: `endless` is `withInfinity`, since it returns a display with its own word for infinity rather than making anything endless.
  
  ```ts
  // before
  const timeout = endless(unit('ms'), 'never');
  // after
  const timeout = withInfinity(unit('ms'), 'never');
  ```
  
  <!-- entry: breaking api -->

### Minor Changes

- 5f856dc: `arrowMove` moved from `@weasel-js/ui-input` to `@weasel-js/quantity`, beside `COARSE_STEPS`; it is unchanged.
  
  ```ts
  // before
  import { arrowMove } from '@weasel-js/ui-input';
  // after
  import { arrowMove } from '@weasel-js/quantity';
  ```
  
  <!-- entry: breaking api -->
- 935346c: `displayKindRegistry` lists every display kind by its tag, with the kinds each `registerDisplayKind` call shadows.
  
  It holds the built-ins, which report source `'kit'`, and what `registerDisplayKind` added.
  
  <!-- entry: api -->
- e06225e: A number shown with no locale given is written in the browser's language, and `en-US` where there is no browser.
  
  `present`, `qty`, `parseAs`, `formatNumber`, `formatCompact`, `parseNumber` and `menuNumberText` used to default to `en-US`; they now default to `defaultLocale()`, a new export: `navigator.language` narrowed by `fieldLocale` to one whose numbers read back as shown. Text written to be saved or read by a program passes `{ locale: 'en-US' }` itself.
  
  <!-- entry: rank=10 api behavior -->
- 7785bd5: `multiplier({ figures })` shows a factor to that many significant figures in place of `places` decimals, so `0.0254×` and `1,230×` both read whole.
  
  <!-- entry: api -->
- 758459f: `scaleBar` takes a `locale` and writes its label's number in it.
  
  It defaults to `defaultLocale()`, the browser's language, as `present` does: `scaleBar({ pxPerUnit, scopes, locale: 'de-DE' }).label` reads `0,2in`.
  
  <!-- entry: api fix -->
- 8fb09ad: `unitRegistry` lists the unit catalog by every name, symbol and alias, with the units a registered one shadows there.
  
  The built-ins report source `'kit'`. `catalogUnits()` now lists the built-ins in their order, a registered unit in place of a built-in of its name, then the other registered units in the order their names were first registered.
  
  <!-- entry: api -->

### Patch Changes

- 8257aa7: `formatUnit` writes a value of 1e21 or more with its whole exponent: `1.5e+30mm`, where it wrote `1.5e+3mm`.
  
  <!-- entry: fix -->
- e0f4c91: Registering a unit or display kind over a built-in one replaces it without a development warning.
  
  <!-- entry: behavior -->
- 38095a2: A field with typed units, such as `unit()` with `accepts` or `bytes()`, reads a long pasted compound value in time linear in its length.
  
  <!-- entry: fix perf -->
- d30164d: A `fraction({ of })` field reads a long run of spaces in linear time, and reads a constant with a spaced sign (`- π`) as its negative.
  
  <!-- entry: fix perf -->
- 04d5af6: Currency fields read scientific notation with its exponent and sign intact.
  
  <!-- entry: fix -->
- 04d5af6: Currency fields preserve en-US decimal and grouping marks when reading input in another locale.
  
  <!-- entry: fix -->
- c98a300: Reading a long run of spaces as a duration takes time linear in its length.
  
  <!-- entry: fix perf -->
- 04d5af6: Numbers with a magnitude suffix also read an exponent, so `1e3k` reads as one million.
  
  <!-- entry: fix -->
- cdbafb8: A `fraction` counted in a constant reads typed digits too large for a number, such as `1e308π`, as NaN rather than as infinity.
  
  <!-- entry: fix -->
- 3005391: A `fraction({ of: 'e' })` field reads exponent notation such as `1e3` as the number it writes, and `e` as a factor only where it stands as one.
  
  <!-- entry: fix -->
- 3311dde: A `fraction()` or `ratio()` field reads a typed division by zero, such as `1/0` or `-1:0`, as NaN rather than an infinity.
  
  <!-- entry: fix -->
- 5b11625: Typed `Infinity`, `INF`, and `INFINITE` read as infinity in Turkish and Azerbaijani locales, as they do in every other.
  
  <!-- entry: fix -->
- afbe8c3: Parsing and `fieldLocale` cache at most 64 locales, so a page seeing many distinct locale tags no longer grows memory for each.
  
  <!-- entry: fix perf -->
- 8bf1866: Reading a long run of typed digits takes time linear in its length.
  
  <!-- entry: fix perf -->
- c4bcb94: A `multiplier` display with `symbol: ''` reads typed numbers back instead of reading every one as NaN.
  
  <!-- entry: fix -->
- e59f1ae: A `multiplier()` field reads a long run of spaces in linear time.
  
  <!-- entry: fix perf -->
- a8ff1e9: `parseAs` and a quantity's `.parse()` read text holding a line break as NaN instead of throwing a `TypeError`.
  
  <!-- entry: fix -->
- 25e8f76: A `percent` display speaks the number it shows: 0.145 shows `15%` and is now spoken `15 percent`, not `14 percent`.
  
  <!-- entry: fix -->
- 3a07b60: Reading a long run of spaces as a fraction, percent or ratio takes time linear in its length.
  
  <!-- entry: fix perf -->
- b73c8ef: A range's dash is spaced only when an end shows a minus sign, so a negative end that rounds to `0` writes `0–5`, not `0 – 5`.
  
  <!-- entry: fix visual -->
- 6274bad: A `roman()` field rounds a typed decimal to the whole number it shows, as `integer()` and `ordinal()` fields do: `2.5` reads as 3.
  
  <!-- entry: fix -->
- 70213a5: `scaleBar` picks its default length with geom's `niceStep`, and so depends on `@weasel-js/geom`.
  
  <!-- entry: internal -->
- b72cf48: `scaleBar` labels a bar shorter than one of every unit in the system's smallest unit, such as `0.001mm`, where it showed `0m`.
  
  <!-- entry: fix -->
- b34f11e: A `scientific` display shows and speaks NaN as `NaN`, as every other display does, rather than as `NaN × 10⁰`, and writes no MathML for it.
  
  <!-- entry: fix -->
- 04d5af6: Scientific notation reads with spaces or line breaks around the value.
  
  <!-- entry: fix -->
- 5603bef: `spinKey` brings a value already past an endless `max` or `min` back to that bound, as it does without `endless`, instead of sending it to infinity.
  
  <!-- entry: fix -->
- 126d17f: A negative under `ordinal()`, or under a registered kind with no `speak` of its own, is spoken with the word `minus`: `minus 3rd`.
  
  <!-- entry: fix -->
- d17a134: A quantity converted with `.to()` reads typed text in the unit it now shows, through a unit display's `accepts` table rescaled into that unit.
  
  <!-- entry: fix -->
- 4e68cf0: `resolveUnitExpr` resolves a sum, a product, or a compound value of tens of thousands of terms instead of overflowing the stack.
  
  <!-- entry: fix -->
- ff5f066: A typed number whose unit scales it past the range of a number, such as `1e308ft` shown in inches, reads as NaN rather than an infinity.
  
  This holds in `unit()`, `bytes()`, and `duration()` fields and in `parseNumber`.
  
  <!-- entry: fix -->
- f164d0e: `QuantityView.to` shows the converted value in the target unit when its display names a unit.
  
  `qty(tag(12, unit('mm'), 'mm')).to('cm', METRIC_MM).text` is `1.2cm`.
  
  <!-- entry: fix -->
- ba8d3a0: A `zoom` display at 2x or below shows the percentage a `percent` display would: 1.005 shows `101%`, not `100%`.
  
  <!-- entry: fix -->
- 857e1fc: A range of values written in several units, such as a duration in `units` style, keeps every unit on both ends: `2m 5s–3m 5s`.
  
  <!-- entry: fix -->
- ba7e062: `resolveUnitExpr` throws its own `unitExpr:` error for parentheses or signs nested more than 1000 deep, rather than overflowing the stack.
  
  <!-- entry: fix -->
- Updated dependencies [e973dcd]
- Updated dependencies [851a4d3]
- Updated dependencies [d764d06]
- Updated dependencies [a98ad34]
- Updated dependencies [2c2ab71]
- Updated dependencies [4fb8cbf]
- Updated dependencies [9249b26]
- Updated dependencies [ec44e4c]
- Updated dependencies [4f264d0]
- Updated dependencies [84028cb]
- Updated dependencies [29d293c]
- Updated dependencies [c3da788]
- Updated dependencies [ece64a6]
- Updated dependencies [fcc5602]
- Updated dependencies [bfc26b4]
- Updated dependencies [0046729]
- Updated dependencies [fcc5602]
- Updated dependencies [ece64a6]
- Updated dependencies [ece64a6]
- Updated dependencies [36dac61]
- Updated dependencies [27eb7f9]
- Updated dependencies [754e0c6]
- Updated dependencies [aedb49f]
- Updated dependencies [daba59f]
- Updated dependencies [7a053e0]
- Updated dependencies [acb38fe]
- Updated dependencies [644baad]
- Updated dependencies [cbd9a26]
- Updated dependencies [8c2d558]
- Updated dependencies [af85c85]
- Updated dependencies [6a9cd12]
- Updated dependencies [af85c85]
- Updated dependencies [5d79d0e]
- Updated dependencies [43e65cf]
- Updated dependencies [e280844]
- Updated dependencies [f889447]
- Updated dependencies [b9a8c62]
- Updated dependencies [a3caa9d]
- Updated dependencies [1dc92ce]
- Updated dependencies [ced5841]
- Updated dependencies [4949266]
- Updated dependencies [9f6da2d]
- Updated dependencies [15a78d8]
- Updated dependencies [f54c013]
- Updated dependencies [2acda2a]
- Updated dependencies [1cc8fea]
- Updated dependencies [3588b89]
- Updated dependencies [9a45d4a]
- Updated dependencies [4f2ce5c]
- Updated dependencies [4e54b4e]
- Updated dependencies [2b26641]
- Updated dependencies [eec8a23]
- Updated dependencies [353033f]
- Updated dependencies [27f0928]
- Updated dependencies [a3f0833]
- Updated dependencies [0157b15]
- Updated dependencies [4f35254]
- Updated dependencies [0118cd0]
- Updated dependencies [70213a5]
- Updated dependencies [4f9848f]
- Updated dependencies [4c0bb1b]
- Updated dependencies [4dff167]
- Updated dependencies [514f6ad]
- Updated dependencies [d455bd2]
- Updated dependencies [11c9e5f]
- Updated dependencies [241446a]
- Updated dependencies [81cc3f8]
- Updated dependencies [e0a11e4]
- Updated dependencies [e280844]
- Updated dependencies [a7fd87a]
- Updated dependencies [0f0c7e5]
- Updated dependencies [ce89e1f]
- Updated dependencies [c4d419b]
- Updated dependencies [da7dd2e]
- Updated dependencies [8cbcaf4]
- Updated dependencies [2d649c0]
- Updated dependencies [5b84935]
- Updated dependencies [02900a7]
- Updated dependencies [308226e]
- Updated dependencies [b2ecf6d]
- Updated dependencies [8af195e]
- Updated dependencies [7459739]
- Updated dependencies [5d43ec9]
- Updated dependencies [57af464]
- Updated dependencies [2338cee]
- Updated dependencies [8882b53]
- Updated dependencies [174d6ef]
- Updated dependencies [a20fc8c]
- Updated dependencies [a2fbf00]
- Updated dependencies [e6871f1]
- Updated dependencies [1ad4f25]
- Updated dependencies [1eb7552]
- Updated dependencies [7863d23]
- Updated dependencies [de8f61d]
- Updated dependencies [ec23b4e]
- Updated dependencies [de8f61d]
- Updated dependencies [28b5165]
- Updated dependencies [ff70ebe]
- Updated dependencies [0f43324]
- Updated dependencies [f4b9a4a]
- Updated dependencies [adb1290]
- Updated dependencies [4f2d1e0]
- Updated dependencies [ece64a6]
- Updated dependencies [9c507b5]
- Updated dependencies [9c507b5]
- Updated dependencies [ff4504e]
- Updated dependencies [58f9d2e]
- Updated dependencies [c67bcfa]
- Updated dependencies [f04bbbc]
- Updated dependencies [0f60e3d]
- Updated dependencies [5124d5a]
- Updated dependencies [0f60e3d]
- Updated dependencies [3207a40]
- Updated dependencies [e49aa18]
- Updated dependencies [70076bc]
- Updated dependencies [6a9a3dc]
- Updated dependencies [3f553ff]
- Updated dependencies [5d75785]
- Updated dependencies [dd5a540]
- Updated dependencies [4a4d7c9]
- Updated dependencies [73f549e]
- Updated dependencies [73f549e]
- Updated dependencies [a13982c]
- Updated dependencies [52ee422]
- Updated dependencies [73f549e]
- Updated dependencies [4bcea5f]
- Updated dependencies [6fcc7aa]
- Updated dependencies [eb8fe62]
- Updated dependencies [e9613f8]
- Updated dependencies [f004638]
- Updated dependencies [52d9d64]
- Updated dependencies [e3c67e9]
- Updated dependencies [34090f0]
- Updated dependencies [03b9392]
- Updated dependencies [15e923d]
- Updated dependencies [5962dc2]
- Updated dependencies [5dae54d]
- Updated dependencies [0208a3b]
- Updated dependencies [bb7bb11]
- Updated dependencies [ee1de44]
- Updated dependencies [56fda8d]
- Updated dependencies [f88d616]
- Updated dependencies [1c2c1ac]
- Updated dependencies [1d8e163]
- Updated dependencies [e08d172]
- Updated dependencies [429e80c]
- Updated dependencies [002ff57]
- Updated dependencies [7a7ea82]
- Updated dependencies [9521334]
- Updated dependencies [12cfcfc]
- Updated dependencies [415e5b8]
- Updated dependencies [e68cb62]
- Updated dependencies [0ee2887]
- Updated dependencies [767af8a]
- Updated dependencies [fb702eb]
- Updated dependencies [c11f37e]
- Updated dependencies [e39dbc5]
- Updated dependencies [98d2f9a]
- Updated dependencies [cf2ad81]
- Updated dependencies [60c082d]
- Updated dependencies [1e58c0d]
- Updated dependencies [d3b462a]
- Updated dependencies [49f1f5b]
- Updated dependencies [1f05956]
- Updated dependencies [a8efdf5]
- Updated dependencies [774e9cc]
- Updated dependencies [e841e68]
- Updated dependencies [18f7289]
- Updated dependencies [a5caeed]
- Updated dependencies [34b8a3f]
- Updated dependencies [e3148d0]
- Updated dependencies [0d977b8]
- Updated dependencies [12816b7]
- Updated dependencies [aec0cec]
- Updated dependencies [5202a9f]
- Updated dependencies [174070d]
  - @weasel-js/geom@2.0.0
  - @weasel-js/registry@2.0.0

## 1.19.1

### Minor Changes

- c9adfef: The `compact` and `zoom` displays write and read their number in the locale they are given: `40,0K` and `2,5x` in `de-DE`.
  
  `formatCompact(value, decimals, locale)` takes the locale as a third argument, `en-US` by default. The `K`/`M`/`B`/`T` suffix stays as it is in every locale, since `parseNumber` reads it and `Intl`'s own compact words (`2 Mio.`) would not read back.
  
  <!-- entry: api behavior -->
- 97be45c: `fieldLocale(locale)` is exported: the locale a number field can show and read in, given the one asked for.
  
  It keeps the locale where every number it writes reads back as that number, else writes it with Latin digits (`-u-nu-latn`), else falls back to `en-US`, which is also what no locale, or a tag `Intl` refuses, gets.
  
  <!-- entry: api -->
- d254251: A unit form says whether it is `raised`, set smaller and higher when attached to a number, as `%` is.
  
  It marks a glyph that sits full size on the baseline, unlike `°`. `registerUnit` takes `raised` on a form.
  
  <!-- entry: new api -->

### Patch Changes

- 039b7ad: Removing a `registerDisplayKind` registration restores the one it replaced, as `registerUnit` does.
  
  <!-- entry: fix -->

## 1.19.0

### Patch Changes

- 0e15698: `fraction` and `ratio` displays read typed text in the locale `parseAs` is given: `0,5` is one half in `de-DE`, and `١/٢` in `ar-EG`.
  
  <!-- entry: fix -->
- 041dbf7: A `duration({ style: 'units' })` reads its own text back in a locale that groups with a period: `0.010s` in `de-DE` is a hundredth of a second.
  
  <!-- entry: fix -->
- 4ff3e3e: `endlessTrack` puts its infinity stops on the step grid, so a step past a max of 4.1 is 4.2, and Page Down from ∞ lands on a grid value.
  
  <!-- entry: rank=-5 fix -->
- 785627a: `parseNumber` and `parseSignedNumber` read a minus sign (U+2212) in the exponent, so `−1e−3` is −0.001 rather than `NaN`.
  
  <!-- entry: fix -->
- 3e4a895: A step of `1e-7` shows seven decimal places, and a value typed at a unit scale written as `1e-7` is stored without binary dust.
  
  `@weasel-js/quantity` exports `decimalPlaces`, which counts the decimal places a number is written with, exponent form included, capped at 20. Stepping, a slider step's readout, the token scale slider and a linear pref unit all count with it.
  
  <!-- entry: fix api -->
- 302c660: `snapToStep` rounds a decimal half away from the origin: `0.35` at a step of `0.1` snaps to `0.4`, and `-0.35` to `-0.4`.
  
  <!-- entry: fix -->
- 0cff741: `parseUnitExpr` throws on a compound value with a term that carries no unit, such as `2 3` or `1ft 2`, as `parseNumber` refuses `5ft 3`.
  
  A compound of measures such as `5ft 3in` reads as before.
  
  <!-- entry: fix -->
- b1309b2: `parseUnitExpr` throws on a literal past the range of a number instead of reading it as `Infinity`.
  
  <!-- entry: rank=-5 fix -->
- 30c0e8e: A unit catalog in `@weasel-js/quantity` gives each unit one symbol, compact form and spoken name, read wherever units are shown or typed.
  
  Each entry has a unit's canonical name, its symbol, a compact form for tight spaces (`″` for `in`, `′` for `ft`), the aliases that read as it, its spoken names or `Intl` unit, its CSS unit, and whether its glyph attaches to the number (`°`, `′`, `″`, `%`). `catalogUnit`, `unitSymbol`, `unitSpellings`, `withUnit` and `speakUnit` read it, and `registerUnit` adds or replaces a unit and returns a function that takes it back out. The `unit` display, the bytes and duration displays' speech, `parseNumber`'s alternate spellings and `prefsCss`'s CSS units all read the catalog, in place of the tables each kept.
  
  `UnitDisplay` and a prefs unit take `compact: true` for a unit's compact form, and a unit is written as the catalog writes it, so `unit('deg')` and a prefs unit with `suffix: 'deg'` show `°`.
  
  In `@weasel-js/ui`, a field's or readout's unit whose glyph attaches stays on the value's line in every layout, including an inline slider row that hangs word units below its readout, and is out of flow, so the field is the same size with it as without. The catalog decides which units attach: a property field's string `unit`, a menu number row's `suffix` and a read-only readout all ask it. `QuantityText`'s `unit` takes `compact` and marks an attaching unit `data-attach`.
  
  Breaking: `unit('"')` now shows `12″` and `unit("'")` shows `1′`, the compact forms those marks are aliases of, and a unit named by an alias shows its symbol (`deg` shows `°`). A degree passed as `<sup>°</sup>` still draws as given but no longer attaches; pass the string `'°'`. `ResolvedPrefUnit.suffix` is the text a field shows, the catalog's form of the one written. Typed text reads every spelling the catalog knows for a unit a table accepts, so a field accepting `deg` also reads `°`. A scale indicator's label is spoken through the catalog, `Scale: 10 feet`.
  
  <!-- entry: rank=20 breaking api new visual pick -->
- 592f6ec: `resolveUnitExpr` throws on a division by zero and on a result past a number's range, rather than returning `Infinity` or `NaN`.
  
  <!-- entry: fix -->

## 1.18.2

No changes in this release.

## 1.18.1

No changes in this release.

## 1.18.0

### Patch Changes

- 26e836e: Fix rounding, token-reading and CSS-escaping bugs in prefs, quantity and theme
  
  - A linear pref unit's shown value now rounds a negative half away from zero, as its formatted text does: `-0.125` at two places shows `−0.13` in the field, not `−0.12`.
  - The `ordinal`, `roman` and `integer` kinds round a half away from zero, as the numbers they show do: `-2.5` reads `−3rd`, not `−2nd`, and typing `-2.5` into an integer field reads as −3.
  - `tokenPx` reads a bare `0` as 0px instead of throwing, so a theme that sets a radius to `0` no longer breaks the HUD's panel drawing.
  - `prefsCss` escapes line breaks in the strings it writes; a string pref that held one used to lose its declaration.
- d83476e: Fix edge cases in quantity formatting, color parsing and paint keys, and in `.lbx` output.
  
  - A `compact` value that shows as `1.00K` (999.6, say) is now spoken `1 thousand`, not `1.00K`.
  - `nearestFraction` reads a denominator cap under 1 as 1 instead of returning a fraction over 0.
  - `parseColor` throws on an empty or non-decimal channel: `rgb(255, 0, 0,)` used to parse as transparent red, `rgb(1 2 3 / foo)` as opaque, and `rgb(0x10, 0, 0)` as hex.
  - `paintKey` gives two solids one key when their colors are the same color spelled differently (`#fff`, `#FFFFFF`, `white`).
  - `sampleGradientStops` reads a NaN position as the first stop instead of writing `#NaNNaNNaNNaN`, and answers an empty stop list in hex (`#00000000`) like every other answer.
  - `hexToColorLiteral` leaves `alpha` off a fully opaque `#rrggbbaa`, as `cssColorLiteral` does.
  - `writeLbx` frames a rect drawn with a negative width or height where it lies, and writes a cut position given twice only once.
- 1e0adbb: Fix lookups, hue interpolation and bus ramps in quantity, paint and audio.
  
  - A unit, display kind or spoken unit named for an `Object.prototype` member (`toString`, `constructor`) reads as unknown: `unitScale` throws, the display falls back to `decimal`, and the unit is spoken by its name, instead of picking up the inherited function.
  - `snapToStep` and spin keys keep every decimal of a step written in e-notation: a step of `1.5e-7` now snaps to multiples of it rather than of `1e-7`.
  - `lerpHueDeg` keeps the sign of a half turn, as CSS's hue fixup and `lerpOklch` do: 180° to 0° under `shorter` now passes 90°, not 270°. This changes theme ramps between exactly opposite hues.
  - `parseColor('constructor')` and the other `Object.prototype` names throw as unrecognized colors, and `cssColorNotation` answers `null` for such a space instead of throwing a `TypeError`.
  - `paintKey` folds a solid's `opacity` into its color's alpha, so `rgba(255, 0, 0, 0.5)` and `#f00` at opacity 0.5 share a key, as they draw the same.
  - Changing one bus's gain, mute or solo no longer cuts another bus's gain ramp short: only faders whose value changed are written.

## 1.17.3

No changes in this release.

## 1.17.2

### Patch Changes

- 5cb2995: `endlessTrack` keeps infinity reachable on a range with no width and no step. With `min` equal to `max` its infinity stop used to sit on the range's own end, so a slider or spin field over it could never reach infinity. The stop now sits one unit out.
- 4c781a6: A negative number in a locale that writes a bidi mark before its sign (`ar-EG`) now shows the real minus sign in every kind and is spoken "minus …": `bytes`, `unit`, `roman`, `multiplier` and `formatNumber` kept the ASCII hyphen there, and no kind spoke the sign. `signed` and `spokenSign` look past such a mark, and every kind writes its sign through `signed`.
- a08b740: `scientific` keeps its exponent in a locale that writes its own digits: in `ar-EG`, 1,234,567 showed as `١٫٢٣ × 10`, with the power dropped, and `1.23e6`'s form wrote `NaN` for it. Text in such a locale's digits now also reads back.
- 29f15a5: `spinKey` lands a step that would cross an endless bound on the bound itself, as a slider thumb does: Page Up from 5 on a 0–10 field whose top is endless went straight to infinity, and so did an arrow from 9.5 with a step of 1. The next press past the bound reaches infinity as before. Every number field and menu value that spins through `spinKey` follows.

## 1.17.1

No changes in this release.

## 1.17.0

### Patch Changes

- 4264abb: `parseSignedNumber`'s docs called it the inverse of `formatNumber`, which writes `1,234` for a thousand and up; it reads that as NaN. The docs now say so and point at `parseNumber`, which reads the grouped form back.
- d53bb96: Rulers along the top and left of a 2D canvas. `createRulers` (guides) returns a contribution for `<SceneCanvas ambient>` that follows the view and the pointer, claims presses on the ruler strips, and turns a drag off a ruler into a guide, a drag on a guide into a move, and a drop back on a ruler into a removal, each one undo step through `addGuideOp`, `replaceGuideOp`, and `removeGuideOp`. `<Rulers>` (ui) draws them, and `rulers.settled` leaves the guide being moved out of a guides layer while the rulers draw it where it is going. The labeled step is the one `scaleBar` picks, and the labels read in the unit scopes of the frame under the pointer, falling back to the document's, so inside a frame declaring `drawnAt` they read its true lengths. The rulers' look is provisional: theme tokens only, to be settled.
  
  Alongside: `useGuides()` gains `subscribe`, which `createGuidesLayer` takes so a canvas repaints when a guide comes or goes; `guideSnapSource` offers nothing for a guide whose id the gesture excludes; and `scaleBar` now says which `unit` its label is written in.

## 1.16.2

No changes in this release.

## 1.16.1

### Patch Changes

- 017246d: A number leaf whose unit sets `precision` now shows that many places, trailing zeros included: `1.5` at `precision: 2` reads `1.50`, so a column of them lines up. The field, a menu's number row and the unit's `format` (tooltips, dialog summaries) all agree, and a leaf's own `display` still wins. Typing is left alone until the field commits. This changes what existing precision units show: the default node properties' rotation, at `precision: 1`, reads `45.0°` where it read `45°`. `resolvePrefUnit` returns the unit's `display`, and `formatUnit` takes a `pad` option (its options are exported as `FormatUnitOptions`).

## 1.16.0

No changes in this release.

## 1.15.2

No changes in this release.

## 1.15.1

### Patch Changes

- 5e66a10: A unit scope can declare the magnification its frame is drawn at: `units: { system, drawnAt: 0.4 }` on a node
  whose scale `transform` draws its children at 0.4×. The declaration draws nothing; it says what the transform is
  meant to be, so lengths read on screen can be divided back to the size they were modeled at.
  
  - `magnificationOf(scopes)` (quantity) multiplies the chain's `drawnAt`; `sceneMagnification(scene, ids)` and
    `sceneDeclaredScopes(scene, id)` (core) read it off a scene.
  - Equal-spacing snap marks and `distanceReadout` divide their lengths by the declared magnification of the nodes
    they measure.
  - `undeclaredMagnifications(scene)` (core) lists every container under a declared scope whose children are drawn
    at a size its scopes do not declare, and `SceneCanvas` warns once per container in development: a container
    drawn at 1.5× with nothing declaring it is what turns a 20″ cabinet into 30″ of board.
  - `scaleBar` (quantity) picks a round length for a frame's scopes, and `<ScaleBar>` (ui) draws it, labeled in the
    frame's own units and saying what size the frame is drawn at.

## 1.15.0

No changes in this release.

## 1.14.2

No changes in this release.

## 1.14.1

No changes in this release.

## 1.14.0

### Patch Changes

- b59380e: Holding a step chip on a `@weasel-js/hud` canvas menu's number row now repeats, as a `@weasel-js/ui` number field's steppers do: one step on the press, then after 400 ms one every 60 ms until release, until the pointer leaves the chip, or until the value reaches its bound. The step now comes on the press rather than the release. `attachMenuHost` and `createMenuWidget` take `repeat` to time it.
  
  `@weasel-js/headless` exports `createStepRepeat`, the hold-to-repeat both run, with `REPEAT_DELAY_MS`, `REPEAT_EVERY_MS`, and `Scheduler` / `timerScheduler` for the clock it runs on; `@weasel-js/menu`'s `MenuScheduler` is now that `Scheduler`. `@weasel-js/quantity` exports `canSpin(key, from, bounds)`, whether a spin key moves a value anywhere, which `menuNumberCanStep` and `UnitField`'s steppers both use. This adds API.
- 624cf38: `scientific()`, a display kind for powers of ten: `1.23 × 10⁶` at three significant figures by default, `engineering: true` for exponents in multiples of three (`12.3 × 10³`), and `form: 'e'` for `1.23e6`. It speaks `1.23 times 10 to the power of 6`, has a MathML form, and reads back its own text as well as `1.23e6`, `1.23*10^6`, and `1.23 x 10^-4`.
- d5c4ee6: A tree's Left and Right mirror in a right-to-left list: `TreeShape` takes `dir`, and `rowKey` passes a list's own `dir` to it, so Left opens a branch and Right closes it under `'rtl'`. `COARSE_STEPS` now lives in `@weasel-js/quantity`, which `spinKey`'s Page Up and Page Down read, and `@weasel-js/headless` re-exports it as before.

## 1.13.0

### Patch Changes

- 04b862d: Scene node kinds are now `mark` and `group`, replacing `leaf` and `container`, and any node may have children. `ContainerNode` and `LeafNode` are now `GroupNode` and `MarkNode`; `AddNodeSpec.kind` is `'mark' | 'group'`, and `isLeaf(node)` and `hasChildren(node)` ask whether a node has children. This breaks code that names the old kinds. Scenes save as version 2, and a version 1 save still loads: its leaves become marks and its containers become groups, unless the `classifyV1` option of `sceneFromJSON(json, { classifyV1 })` says otherwise. `V1Classifier` and `nodeKindOf` are exported from `@weasel-js/core`. `@weasel-js/svg`'s `SvgSceneDraft.kind` changed from `'container' | 'leaf'` to `'group' | 'mark'`.
- 86f67ad: `fraction` and `ratio` displays give a value above 1 proportionally fewer denominators to choose from, so a large value reads as a whole number or a simple fraction: 749.81 shows `750` rather than `15746/21`. Values under 1 are unchanged.

## 1.13.0-rc.0

### Patch Changes

- 04b862d: Scene node kinds are now `mark` and `group`, replacing `leaf` and `container`, and any node may have children. `ContainerNode` and `LeafNode` are now `GroupNode` and `MarkNode`; `AddNodeSpec.kind` is `'mark' | 'group'`, and `isLeaf(node)` and `hasChildren(node)` ask whether a node has children. This breaks code that names the old kinds. Scenes save as version 2, and a version 1 save still loads: its leaves become marks and its containers become groups, unless the `classifyV1` option of `sceneFromJSON(json, { classifyV1 })` says otherwise. `V1Classifier` and `nodeKindOf` are exported from `@weasel-js/core`. `@weasel-js/svg`'s `SvgSceneDraft.kind` changed from `'container' | 'leaf'` to `'group' | 'mark'`.
- 86f67ad: `fraction` and `ratio` displays give a value above 1 proportionally fewer denominators to choose from, so a large value reads as a whole number or a simple fraction: 749.81 shows `750` rather than `15746/21`. Values under 1 are unchanged.

## 1.12.0

No changes in this release.

## 1.11.1

### Patch Changes

- 433540d: A container's unit scope (`ContainerNode.units`) now reaches grid snapping and node property
  fields. A scope converts what is shown, typed and snapped to; every pose is still stored in world
  units, and pose composition does not scale by it.
  
  - `gridSnapSource({ scopes: { root, spacing? } })` snaps the subject on the pitch of the unit
    scope its nodes share, so a node inside a millimeter sub-assembly snaps on millimeter spacing.
    `spacing` is read in that scope's units unless `scopes.spacing` gives a pitch per scope.
    `scopedGridPitch` answers the pitch for a chain of scopes.
  - A snap source is told the gesture's subject: `SnapCollect.ids`.
  - `sceneSharedUnitScopes(scene, ids, root)` is the run of unit scopes every node of `ids` sits in.
  - A number leaf takes `measure: 'length'` for a length stored in world units.
    `prefLeafInScopes(leaf, scopes)` gives such a leaf the unit of the scopes it is shown in, built by
    `scopedPrefUnit(scopes)`: shown in the innermost scope's base unit, with every unit of its system
    accepted as typed text. The kit's node schemas mark X, Y, W, H and text padding as lengths.
  - `SelectionPanel` takes `units`, the scene's outermost scope; given it, a length field shows the
    selected nodes' shared scope.

## 1.11.0

### Patch Changes

- 90851d1: A schema drawn as a menu keeps its number, color, and string leaves. `resolveSchemaMenu` turns a number leaf into a new `number` menu entry, in the units the leaf shows, and a color leaf into a new `color` entry; a string reads as a disabled `Name: value` row. Both are new `MenuEntry` kinds, so code that switches over every kind needs a case for each.
  
  A number row edits in place and the menu stays open. The DOM menu holds a field in the row: Enter on the highlighted row moves focus into it, the arrow keys step it there, and Enter or Escape hands focus back to the menu. The HUD menu draws a minus and a plus chip either side of the value. In both, `+` and `-` step the highlighted row. The menu controller's new `numberValue`, `setNumber`, and `spin` hold what was set while the menu is open, and `menuNumberText` prints a value as a renderer with no field does.
  
  A color row shows a swatch and the hex and is read-only in both menus.
  
  `clampToBounds`, `snapToStep`, and `spinKey` move from `@weasel-js/ui`'s internals to `@weasel-js/quantity`, where the menu model steps with them too.
- 797bf34: A number row in a menu drawn from a schema now honors the leaf's `endless` and `infinity`. An endless end sits one step past its bound, as it does on an endless slider, so stepping up from the bound reaches infinity, and an infinity stored there shows as the leaf's word for it, with no unit after it. This holds in the DOM menu and the HUD menu alike. The DOM menu's field also reads typed units now, in any unit the leaf's `unit` accepts.
  
  `clampToBounds` and `spinKey` in `@weasel-js/quantity` take an `endless` bound. `endlessAllows`, `endlessAt`, `endlessTrack`, and the `Endless` type have moved there from `@weasel-js/ui`, which still re-exports `Endless`. `UnitField` takes `endless` as well, so a property row's plain number field keeps an infinity typed at an endless end where it used to clamp it to the bound. `prefUnitAccepts` is now exported from `@weasel-js/prefs`, which ui and routing both use. `prefDisplayBounds` returns the leaf's `endless`, with its ends swapped under a unit that runs backward. `MenuNumberEntry` gains `endless`, `infinity`, and `accepts`. `menuNumberText` now takes the entry in place of a suffix and a display.
- 59b5936: A fraction display takes a third form, `fraction({ form: 'stacked' })`. It writes the same text and HTML that `inline` does. `present` marks its result `stacked: true` next to the `mathml` form, so a renderer that draws MathML draws the numerator over the denominator. `QuantityText` now does that: it draws the MathML inside the value's `<data value>` and puts the text form, hidden, beside it, so copying the value gives `1/2` and not the bare digits. A screen reader still hears the spoken form. Fractions in `inline` and `diagonal` form draw exactly as before.

## 1.10.1

### Patch Changes

- 886380f: Each README's "API reference" link now opens the package's page on the site, `https://orochi235.github.io/weasel/#pkg/<name>`, where it used to open the TypeDoc site at `/weasel/api/`, which is no longer built. A file comment that sat on an `export { … }` list is now marked as the file's, so an entry's description no longer shows up as the summary of each function the entry re-exports. No code changed. `@weasel-js/labkit` drops `vitepress` from its devDependencies, which nothing used.

## 1.10.0

### Patch Changes

- de319ce: Types a public signature names are exported now, so a consumer can write them down and the API reference links to them. All additions; nothing is renamed or removed.
  
  - core: `ViewLike`, `TargetTransform`, `WeightEnv`.
  - diagram: `DiagramRouter`, `DiagramTextStyle`, `DiagramDerivePose`, `Forest`.
  - font: `DynamicFace`.
  - forge: `ArgCondition`, `ComponentHistory`, `StoryGlobals`, `StoryLayout`, `StoryViewport`, `TimelineSpan`; from `/frame`, `Channel`, `ToFrame`, `FromFrame`, `ConfigAnswers`, `FaultPhase`; from `/shell`, `StoryRegistryOptions`, `StoryChanges`, `IndexEntry`, `CssVarReport`, `TrialFrameCalls`, `Libraries`, `SchemaDescription`, `DescribedShape`, `DescribedEntry`, `SectionDescription`.
  - guides: `SnapToGuidesInsertArgs`, `SnapToGuidesMoveArgs`, and `SnapToGuidesResizeArgs`, each from its own subpath.
  - hud: `AttachHudOptions`, `SourceRect`, `LoupeBaseOptions`.
  - labkit: `MarkPose`, `AnnotationStorage`, `PaintedMark`, `ControlPanelProps`, `ControlPack`, `LoupeBindings`; from `/state`, `InstrumentHooks`; from `/config`, `Branching`, `Fields`, `FieldValues`, `Variants`, `VariantValues`.
  - paint: `InCommandUnits`, `WithPatternHandle`.
  - quantity: `FractionOptions`.
  - renderer: `ShaderStage`, `UniformArray`.
  - routing: `ToolScopes`.
  - svg: `SvgDraftPose`.
  - text-dom: `OverlayRunBase`.
  - theme: `DtcgDocument`; from `/engine`, `SemanticCommon`, `DtcgGroup`, `DtcgAxesExtension`, `DtcgLayer`.
  - ui: `ButtonBase`, `ButtonRegular`, `ButtonIconOnly`, `ToggleBarCommonProps`, `ToastFn`, `Fold`, `DistributiveOmit`, `WalkCtx`, `OverlayPoint`, `DocumentCodec`, `OpenedDocument`, `SchemaRoot`, `AnyNode`, `CurveSamplePoint`.
  
  The names for types that had none of their own to export under (`StoryGlobals`, `TimelineSpan`, `CurveSamplePoint`, the `Diagram*` three, `ShaderStage`, `DtcgGroup`, `ToggleBarCommonProps`) were chosen by an agent.
- 21b6db7: Adds API: a plane's axes can carry different units. `resolveAxes(value, units)` in `@weasel-js/quantity` resolves one value for both axes, or `{ x, y }`, against one `UnitSystem` or one per axis (`PlaneUnits`), and `formatAxes` writes a base-unit point back out with each axis in its own display unit. `axisUnits`, `PerAxis`, `PlaneUnits`, and `PlaneValue` are exported beside them, and all are re-exported from `@weasel-js/core`.
  
  `gridSnapStrategy`, `pointToGridCell`, `createGridLayer`, `createCellHighlightLayer`, and `useGridCellHover` take a per-axis `spacing` and `unitSystem`, so a grid can be 1s wide and 5mV tall. A single value still means a square grid.
- 1ee5335: Adds API: a range and a vector of quantities have a presentation of their own. `presentRange(from, to, fallback?)` gives `1/64–1/2` as text, spoken text (`1 over 64 to 1 over 2`), and HTML, and `presentVector(members, fallback?, { labels })` gives `x 3, y −4`. `rangeParts` and `vectorParts` return the same as one run of parts. Each member shows under its own display, else the fallback.
  
  In the HTML form a composite is a `<span data-composite="range">` or `"vector"` holding one `<data value>` per member, with a `separator` part between and a `label` part before a labeled member.
  
  Decided on an agent's judgment: a unit or percent sign both ends of a range share is written once, after the second (`2–5ft`, `25–50%`); the en dash is spaced when either end is negative (`−5 – −2`); and a composite has no MathML form.
- 38fd203: Adds API: arithmetic across units. `resolveUnitExpr('50% + 2ft', { unitSystem, percentOf })` returns base units, and `parseUnitExpr` returns the expression as plain data (`UnitExpr`), so a stored one resolves again when the length its percentage is measured against changes. It reads `+ - * /`, parentheses, and adjacent terms as one compound value (`5ft 3in`). Both are re-exported from `@weasel-js/core`.
  
  Decided on an agent's judgment: a bare number beside `+` or `-` is base units and beside `*` or `/` a scalar; a measure over a measure is a scalar; a product of two measures, a scalar over a measure, and a unit with an offset (degC) anywhere inside arithmetic all throw; `%` resolves against `percentOf` unless the unit system defines a `%` unit of its own.
- 9ad34e0: Adds API: a unit system nested in another. A `UnitScope` is a `UnitSystem` plus the `scale` one of its base units is worth in the scope around it, so a sub-assembly drawn in millimeters can sit in a scene measured in inches. `resolveScoped(value, scopes)` reads a value against the innermost scope and returns the outermost scope's base units, converting at each boundary; `toRoot` and `fromRoot` convert a bare measure each way; `formatScoped` writes a root measure in an inner unit; and `scopesOf(id, root, tree)` collects the chain for a node from a `parentOf` and a `scopeOf`. All are re-exported from `@weasel-js/core`.
  
  Decided on an agent's judgment: a value is resolved only against the innermost scope's units, so `ft` inside a metric scope throws; and a node's own scope covers its children, not the node, unless `scopesOf` is asked to be `inclusive`.

## 1.9.4

### Patch Changes

- 7905beb: The `fraction` kind wrote a custom constant's `symbol` into its MathML unescaped, so a symbol holding `<` or `&` produced malformed markup. It is escaped like the HTML form.
- afbc295: A small negative value that rounds to zero showed as `−0`: a readout of −0.0004 at two places, `formatUnit(-0.001, 'in', IMPERIAL_INCHES)` as `-0in`, −0.1% as `−0%`. `formatNumber`, `formatCompact`, `formatUnit`, and every display kind now show the zero without a sign.
- 9a6f7a5: Several display kinds could not read back the text they show. `currency` failed in any locale whose currency abbreviation ends in a period (`12,50 kr.` in `da-DK`, `12,50 лв.` in `bg-BG`) and in `ar-EG`, and dropped a typed magnitude suffix, so `$5k` read as 5. `percent` failed where the sign is `٪`, is wrapped in bidi marks (`ar`, `ar-EG`, `fa-IR`), or sits inside the minus (`−%50` in `tr-TR`). `multiplier({ symbol })` could not read its own symbol. `parseAs` now reads all of these.
- 7908e8f: `formatCompact` and the `bytes` kind chose a magnitude before rounding, so a value just under one printed at the wrong width: `formatCompact(999.6)` gave `1000` instead of `1.00K`, and 999,999 bytes showed `1,000 kB` instead of `1 MB`. Both now choose from the rounded value.
  
  `parseNumber` read `0x10` as 16, `0b11` as 3, `0xb` as 233, and `1e400` as Infinity. Text that is not a decimal number, or is too large to be one, now reads as NaN.

## 1.9.3

No changes in this release.

## 1.9.2

No changes in this release.

## 1.9.1

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.1

No changes in this release.

## 1.8.0

### Patch Changes

- 2432ce3: Quantities can be infinite. Every display shows ±Infinity as `∞`, spoken "infinity", and reads `∞`, `inf` and `infinity` back; `endless(display, 'never')` gives a display its own word, shown without a unit beside it and read back when typed. A zoom display used to print `Infinity` here.
  
  A slider can make an end stand for infinity. `Slider` and `PropertyField` take `endless: 'max' | 'min' | 'both'`: the end stop reports ±Infinity, a value of ±Infinity sits there, and the readout shows the display's word. A number pref leaf takes `endless` and `infinity` (its word), and labkit's number builder takes `.endless('never')`, so `f.number(Infinity).range(0, 5000).suffix('ms').endless('never')` reads "never" at the top of its track instead of "5000 ms".

## 1.7.3

No changes in this release.

## 1.7.2

No changes in this release.

## 1.7.1

### Patch Changes

- 51eb721: `parseNumber` and the display parsers now read the digits a locale writes in, so `١٬٢٣٤` typed in `ar-EG` is 1234 rather than NaN. A duration typed on the clock takes the locale's decimal mark before its fraction of a second, so `4:05,5` reads as 245.5 in `de-DE`.

## 1.7.0

### Patch Changes

- f257369: `fraction()` gains two options. `form: 'diagonal'` writes the fraction as superscript digits, the fraction slash and subscript digits (`¹⁄₁₂`), so it stays diagonal wherever the text is drawn, and every fraction display reads that form back. `of` counts in a named constant: `fraction({ of: 'π' })` shows `3π/4`, speaks `3 pi over 4` and reads `3pi/4` back; `π`, `τ` and `e` are built in as `CONSTANTS`, and any `{ symbol, value, spoken }` works. `of` cannot be combined with `mixed`.
  
  Unit fields that accept `in` or `ft` now also accept `"` and `'`, the primes, and the curly quotes a keyboard substitutes for them, and the reverse; `unit('"')` shows inches with the mark and speaks them as inches.
- 408ce25: Typed text reads in the display's locale. `parseNumber` takes a locale, and every display kind passes its own, so what a display shows in `de-DE` (`1.234,5`), `fr-FR` (`1 234,5`), `de-CH` (`1'234.5`) or `en-IN` (`12,34,567`) parses back to the same value. A locale that groups with a space accepts any space there, and `'` and `’` stand in for each other. Where the locale's reading fails the `en-US` one is tried, so `1.5` is still one and a half in `de-DE`; where both succeed, the locale's wins.
  
  A compound unit value reads a grouped number in any term: `1,500ft 3in` is 18,003 inches, where it used to be NaN.
- 455e4bc: New package, `@weasel-js/quantity`: a number anywhere the engine takes one can be bare or tagged (`{ value, unit?, display? }`), and a tagged value keeps its unit and display through JSON, history and every edit (`retag`). A display is plain data — `fraction()`, `ratio()`, `percent()`, `unit('mm')`, `currency('USD')`, `duration()`, `bytes()`, `roman()`, `ordinal()`, `multiplier()`, `zoom()`, `compact()`, `decimal()`, `integer()` — and `qty(value, display)` gives its text, spoken text, unstyled HTML and, for fractions, MathML. `registerDisplayKind` adds a kind or replaces a built-in one.
  
  Breaking: the unit system (`UnitSystem`, `resolveUnit`, `formatUnit`, …) now lives in `@weasel-js/quantity`; core still re-exports the same names. `formatNumber`, `formatCompact`, `parseNumber`, `parseSignedNumber` and `MINUS_SIGN` are no longer exported from `@weasel-js/ui` — import them from `@weasel-js/quantity`. `formatZoom` is gone: use `qty(z, zoom()).text`. A pref's `format: 'plain' | 'compact'` is now `display: Display` (`ToolPrefNumberFormat` and `PrefNumberFormat` are removed), `PropertyField`'s `notation` is now `display`, and labkit's `f.number().format('compact')` is `.display(compact())`.
  
  `PropertyField`, `UnitField`, `Slider` and `BandEditor` take a `display`, which drives what they show, what they read back when typed, and their `aria-valuetext`. A `BandEditor` seam at 1/12 with `display={fraction()}` announces "1 over 12" rather than `0.08333333333333333`, and a band whose `from` is tagged stays tagged through drags, splits and merges. The Timeline rate slider now speaks "4 times" rather than "4x".
