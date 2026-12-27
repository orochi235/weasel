## Re-registering a unit from its removal notification preserves its old list position
- where: packages/quantity/src/catalog.ts:136 (registerUnit)
- scenario: Register custom units A then B. Subscribe to unitRegistry and re-register A when its last registration is removed. The removal notification runs after A's keys disappear but before its name hold is released. The new A takes a second hold and remains before B in catalogUnits(), though its previous registration was gone and the documented order puts the new A last.
- evidence: read
- severity: low
- size: line
- cause: the registry publishes removal before releasing the order hold
- confidence: sure

## A localized date with a mistyped large year can throw instead of returning NaN
- where: packages/quantity/src/kinds/instantCalendar.ts:126 (dayIn)
- scenario: Parse `26/11/999999` with `instant({ fields: { dateStyle: 'short' }, timeZone: 'UTC' })` and locale `th-TH`. The shape accepts the extra year digits and dayIn estimates an epoch beyond Date's range. dateOf then passes it to Intl.DateTimeFormat.formatToParts, which throws a RangeError out of parseAs. Unreadable typed text should return NaN.
- evidence: read
- severity: medium
- size: function
- cause: the calendar year estimate is formatted without a range check
- confidence: sure

## A narrow month shared by two months is accepted in a non-Gregorian calendar
- where: packages/quantity/src/kinds/instantLocalized.ts:74 (instantsOn)
- scenario: With locale `en-US-u-ca-buddhist`, UTC, and fields `{ year: 'numeric', month: 'narrow', day: 'numeric' }`, March 15 and May 15 of 2026 both show month `M` in Buddhist year 2569. The calendar branch feeds all matching dates into one iterator, so instantsOn accepts the first month and silently chooses March. The Gregorian branch treats the same two month senses as ambiguous and returns NaN.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/instantCalendar.ts, packages/quantity/src/kinds/instantLocalized.ts
- size: design
- cause: distinct month senses collapse into a single first-match search
- confidence: likely

## A zone-only clock can sleep through its next daylight-saving change
- where: packages/quantity/src/kinds/instantChange.ts:39 (instantChangeMs)
- scenario: Start a New York instant display showing only `{ timeZoneName: 'short' }` at UTC noon on 1 January 2026, with a seconds value of 1,560,000 and origin set to the corresponding earlier epoch. At rate 1 the hourly scan stops after 400 hours with the same EST text and value 3,000,000. The widening search checks 3,000,000 seconds later in February and 30,000,000 seconds later in December, also EST. It has already skipped the entire EDT season and cannot report the March change.
- evidence: read
- severity: medium
- fix: packages/quantity/src/kinds/time.ts
- size: design
- cause: a finite scan hands recurring zone names to a search that assumes changes persist
- confidence: sure

## Changing the displayed Hebrew year can move the hidden month
- where: packages/quantity/src/kinds/instantCalendar.ts:202 (daysFor)
- scenario: Use a Hebrew-calendar year-only display in UTC, with an origin of April 23, 2024 (15 Nisan 5784), and type the displayed year for 5785. The search borrows the origin month's array index. Since 5784 has Adar II and 5785 does not, that index selects Iyar in 5785 and the result lands on 15 Iyar. The hidden date fields are supposed to preserve 15 Nisan.
- evidence: read
- severity: medium
- size: function
- cause: months are matched by position across leap and common years
- confidence: sure

## A duration input in milliseconds can return a fraction for an exact millisecond
- where: packages/quantity/src/kinds/duration.ts:112 (durationKind.parse)
- scenario: `parseAs('1.001s', duration(), { unit: 'ms' })` returns `1000.9999999999999` instead of 1001. A caller using that duration as an epoch offset in an ms-tagged instant and rendering milliseconds gets the preceding millisecond because the date formatter truncates it to 1000.
- evidence: read
- severity: medium
- size: function
- cause: the exact decimal result is converted through floating-point seconds before dividing by the tag's unit
- confidence: sure

## Reusing a duration abbreviation can change what the screen reader says it measures
- where: packages/quantity/src/kinds/duration.ts:106 (durationKind.speak)
- scenario: Register `{ name: 'step', symbol: 's', spoken: ['step', 'steps'] }` for a step-count display. A 30-second duration still displays `30s` in units style and reads typed `30s` as 30 seconds, but its spoken presentation becomes `30 steps`.
- evidence: read
- severity: medium
- size: function
- cause: speech resolves the mutable symbol while duration formatting and parsing reserve it for seconds
- confidence: sure

## A percent range repeats its shared suffix when one endpoint has unit metadata
- where: packages/quantity/src/composite.ts:49 (sameMeasure)
- scenario: `presentRange(tag(0.2, percent(), '%'), tag(0.5, percent()), undefined, { locale: 'en-US' })` writes `20%–50%`. Both ends format in the same percent kind and its measure ignores the tag, so the documented shared-suffix form is `20–50%`.
- evidence: read
- severity: low
- size: function
- cause: measure comparison treats unused tag metadata as a display unit
- confidence: sure

## The last catalog listing retains removed registrations
- where: packages/quantity/src/catalog.ts:161 (catalogUnits)
- scenario: Open a unit picker while a document's custom units are registered, then close the picker and unload the document, releasing its units. The module's last listing still holds every removed entry through the cached registry snapshot, including the entries shadowed at each key. They remain reachable for the rest of the session if the picker is never opened again.
- evidence: read
- severity: low
- size: function
- cause: cache invalidation only runs when the list is read again
- confidence: sure

## Files read

packages/quantity/src/bands.ts
packages/quantity/src/catalog.ts
packages/quantity/src/composite.ts
packages/quantity/src/cssUnits.ts
packages/quantity/src/endless.ts
packages/quantity/src/fieldLocale.ts
packages/quantity/src/index.ts
packages/quantity/src/infinity.ts
packages/quantity/src/kind.ts
packages/quantity/src/kinds/duration.ts
packages/quantity/src/kinds/instantCalendar.ts
packages/quantity/src/kinds/instantChange.ts
packages/quantity/src/kinds/instantLocalized.ts
packages/quantity/src/kinds/instantParse.ts
packages/quantity/src/kinds/instantShape.ts
packages/quantity/src/kinds/instantZone.ts

<!-- done: 9 findings, files read: 16 -->
