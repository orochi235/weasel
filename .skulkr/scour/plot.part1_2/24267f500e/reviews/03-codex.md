## Common Day.js date formats silently lose task dates
- where: packages/plot/src/gantt/dates.ts:3 (partsOf)
- scenario: A chart imports `dateFormat DD MMM YYYY` and starts a task on `05 Jan 2026`. The tokenizer reads `MMM` as numeric `MM` plus `M`, so the date fails and the task falls back to the first chart date. The advertised Day.js format should read the abbreviated month.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: numeric-only date token table
- confidence: sure

## Short task labels can overwrite the section heading
- where: packages/plot/src/gantt/compile.ts:130 (taskMarks)
- scenario: In a named, one-task section, let an early short bar start at the left edge of the time axis. Give its label enough width that it fits neither in the bar nor to the right. The fallback right-aligns it just left of the bar, inside the section heading's space, on the same baseline as the heading. The two labels should remain legible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: left-side label fallback ignores gutter bounds
- confidence: sure

## Epoch date output switches to notation the parser rejects
- where: packages/plot/src/gantt/dates.ts:105 (formatGanttDate)
- scenario: An `x` chart accepts the decimal timestamp `1000000000000000000000`, but moving a task to that instant writes `1e+21`. The same chart rejects that text on the next schedule. The emitted timestamp should round-trip.
- evidence: read
- severity: low
- fix:
- size: function
- cause: number stringification can emit an exponent
- confidence: sure

## A task outside a dependency cycle can start before its predecessor's displayed end
- where: packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)
- scenario: With January 1 as the first written date, put one-day A after B, one-day B after A, and C after A. The back edge substitutes January 1 for A's start while computing A's end as January 2. B takes January 2–3, A's start becomes January 3, and A's displayed end is clamped to January 3. C still starts January 2 from the stale cached end. The cycle fallback should leave downstream tasks using the same end that the chart displays.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: span normalization runs after dependency resolution
- confidence: sure

## Resizing across a weekend can pick the farther end date
- where: packages/plot/src/gantt/schedule.ts:92 (ganttDurationBetween)
- scenario: A task starts Friday at midnight with weekends excluded. Its one- and two-day duration endpoints are Saturday and Tuesday at midnight. Drag its end to Monday at 01:00. Rounding elapsed calendar days first yields three days, counts Friday only, and chooses Saturday, 49 hours away. Tuesday is 23 hours away and should win.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounds calendar span before inverting excluded-day durations
- confidence: sure

## Long duration inversion counts exclusions the forward calculation skipped
- where: packages/plot/src/gantt/schedule.ts:98 (ganttDurationBetween)
- scenario: Start on Monday January 1, 2024, exclude weekends, and add a duration of 100001 days. The forward calculation intentionally skips the exclusion walk above 100000 and draws the end 100001 calendar days later. Resizing at that same instant counts only 71430 weekdays and saves 71430 days. The plotted endpoint should read back as the duration that produced it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: inverse chooses a different exclusion branch
- confidence: sure

## Editing the date format invalidates existing task dates and date exclusions
- where: packages/plot/src/gantt/schema.ts:91 (ganttSchema)
- scenario: On a populated chart, change the Date format setting from `YYYY-MM-DD` to `DD/MM/YYYY`. The editor saves the new setting while leaving dates such as `2026-02-03` untouched. Starts and explicit ends fall back, and previously excluded date holidays stop counting. A format change should preserve the existing schedule by converting the values or reject an edit that cannot preserve them.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/structure.ts
- size: function
- cause: format setting changes without migrating stored dates
- confidence: sure

## A comma in a date exclusion is mistaken for the separator between exclusions
- where: packages/plot/src/gantt/schema.ts:96 (ganttSchema)
- scenario: With `dateFormat YYYY[,] MM-DD`, the scheduler reads the exclusion `2026, 01-05` as one holiday. In the Excludes field, append `, weekends`. The setter saves `2026`, `01-05`, and `weekends` as three entries, dropping the Monday holiday. Editing the weekend flag should preserve the prior holiday.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unescaped comma-separated field encoding
- confidence: sure

## Replacing exclusions can keep the old list when commas are present
- where: packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)
- scenario: With `dateFormat YYYY[,]MM-DD` and existing excludes `['2026,01-05']`, replace the list with `['2026', '01-05']`. The lists produce equal joined strings and the setter preserves the old valid holiday even though neither new entry is a valid date in the configured format.
- evidence: read
- severity: low
- fix:
- size: line
- cause: array equality loses element boundaries
- confidence: sure

## Setting matching task tags leaves duplicates and noncanonical order in place
- where: packages/plot/src/gantt/structure.ts:132 (setGanttTaskTags)
- scenario: A task loaded with `['active', 'done', 'active']` is passed to `setGanttTaskTags` with `['done', 'active']`. The setter returns the original task with its duplicate and old order, although its contract is to store each tag once in a consistent order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: current tags normalized before the equality check
- confidence: sure

## An overflowing duration passes validation and becomes a zero-length task
- where: packages/plot/src/gantt/text.ts:41 (parseGanttEnd)
- scenario: Paste a duration of 309 nines followed by `d` into the task table. It parses as a duration with amount Infinity and passes the table's date-only validation. Scheduling converts the nonfinite amount to zero, and displaying the field now gives `Infinityd`, which the parser no longer reads as a duration. The input should be rejected before it replaces the task's end.
- evidence: read
- severity: low
- fix:
- size: line
- cause: numeric overflow accepted as duration
- confidence: sure

## An afternoon start lets a day duration run through an excluded day
- where: packages/plot/src/gantt/schedule.ts:83 (endAfter)
- scenario: With `YYYY-MM-DD HH:mm` and weekends excluded, start a one-day task at Friday noon. The loop tests Friday noon only and ends the task at Saturday noon, counting twelve Saturday hours toward the day. Skipping Saturday and Sunday should place its end at Monday noon.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exclusion probes advance by 24 hours from the start instead of splitting at midnight
- confidence: sure

## Clamping an edited date end can still store a date before the task starts
- where: packages/plot/src/gantt/edit.ts:45 (setGanttEndDay)
- scenario: In a date-only chart, a predecessor runs from January 5 at midnight for 12 hours. The next task starts after it at noon and has an explicit January 7 end. Drag that end before the start. The setter clamps the instant to noon and then writes January 5, which reads back as midnight, before the start. The scheduler masks the discrepancy by clamping the rendered span, but the saved date should satisfy the same bound.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamp happens before lossy date formatting
- confidence: sure

## Files read

packages/plot/src/gantt/compile.ts
packages/plot/src/gantt/dates.ts
packages/plot/src/gantt/edit.ts
packages/plot/src/gantt/editor.ts
packages/plot/src/gantt/schedule.ts
packages/plot/src/gantt/schema.ts
packages/plot/src/gantt/structure.ts
packages/plot/src/gantt/text.ts
packages/plot/src/gantt/types.ts

<!-- done: 13 findings, files read: 9 -->
