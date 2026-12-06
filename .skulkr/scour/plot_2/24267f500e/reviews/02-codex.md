## A task label can disappear off the left edge of the chart
- where: packages/plot/src/gantt/compile.ts:131 (taskMarks)
- scenario: In a narrow unnamed chart, put a milestone at the domain minimum and give it a name wider than the remaining space to its right. Layout anchors the label's right edge to the left of the diamond, where the label extends beyond the chart and can be clipped entirely. The label needs a placement that keeps it visible within the chart.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/compile.ts
- size: function
- cause: fallback label anchor has no left-boundary check
- confidence: sure

## Editing a large supported epoch timestamp writes a date that cannot be parsed
- where: packages/plot/src/gantt/dates.ts:105 (formatGanttDate)
- scenario: With dateFormat x, move a task to 1000000000000000000000 ms through setGanttStartDay. The formatter saves 1e+21, which the digit-only parser rejects, so the task falls back to the chart's first date. An accepted epoch value should survive an edit at that value.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/dates.ts
- size: function
- cause: epoch formatter emits exponent notation rejected by its parser
- confidence: sure

## Resizing onto an excluded-day gap can pick the farther endpoint
- where: packages/plot/src/gantt/schedule.ts:92 (ganttDurationBetween)
- scenario: Start a day-duration task on Friday 2026-01-09 at midnight with weekends excluded, then drag its end to Monday 2026-01-12 at midnight. The inverse counts one day and ends the task on Saturday 2026-01-10, two days from the pointer. Two workdays would end on Tuesday 2026-01-13, one day from the pointer, so it should win the nearest-duration edit.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schedule.ts
- size: function
- cause: rounds elapsed days before counting exclusions instead of comparing candidate endpoint distances
- confidence: sure

## A circular dependency can turn a positive duration into a zero-width bar
- where: packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)
- scenario: Make A start after B and B start after A, each with a 1d duration, with A listed first. If the fallback is January 1, A's cached end is January 2, B ends January 3, and A then starts January 3. The final clamp publishes January 3 as A's end too. Cycle recovery should break the dependency while preserving each explicit one-day duration.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schedule.ts
- size: design
- cause: traversal can break a task's internal start-to-end edge and cache an end from the fallback start
- confidence: sure

## Named-month Day.js dates are rejected and tasks fall back to the first date
- where: packages/plot/src/gantt/dates.ts:3 (partsOf)
- scenario: Import a Gantt using dateFormat DD MMM YYYY and a task starting on 12 Jan 2026. MMM is split into MM and M, so both require digits, the start is treated as unreadable, and the task is placed on the fallback day. Editing also emits adjacent numeric month fields instead of the written month name.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/dates.ts
- size: function
- cause: the token list omits abbreviated and full month names
- confidence: sure

## Changing the chart date format in settings invalidates existing task dates and holidays
- where: packages/plot/src/gantt/schema.ts:91 (ganttSchema)
- scenario: In the settings editor, change YYYY-MM-DD to DD/MM/YYYY on a chart containing a dated start of 2026-01-05, a dated end of 2026-01-10, and an exclusion of 2026-01-07. The setting changes immediately while all three strings keep their old format. Scheduling silently replaces the start with its fallback, collapses the end to the start, and stops skipping the holiday. A format edit should preserve the instants or prevent a change that would invalidate them.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/structure.ts
- size: design
- cause: the format selector changes only the interpretation of stored date strings
- confidence: sure

## A valid date-shaped task end is silently changed to a duration by the schema
- where: packages/plot/src/gantt/schema.ts:78 (ganttSchema)
- scenario: Use dateFormat YYYY[d] and a task whose end is the explicit date 2027d. The End field displays 2027d, but re-entering it saves a duration of 2027 days because the generic end parser classifies the text before the chart's date format is consulted. The editor needs to preserve the explicit date on round-trip and distinguish the two meanings when entering a new end.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/text.ts
- size: design
- cause: end-text grammar gives durations precedence without chart format or existing end kind
- confidence: sure

## A duration that overflows to Infinity is accepted and draws a zero-length task
- where: packages/plot/src/gantt/text.ts:41 (parseGanttEnd)
- scenario: Paste 309 nines followed by d into the End field. The syntax matches a duration and conversion yields Infinity, which the schema accepts. The scheduler silently substitutes zero and the formatted End becomes Infinityd, which the parser no longer recognizes as a duration. The edit should reject the overflowing input.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/text.ts
- size: line
- cause: numeric conversion after the duration match is unchecked
- confidence: sure

## A whole-month resize can miss its exact target on long calendar spans
- where: packages/plot/src/gantt/schedule.ts:105 (monthsBetween)
- scenario: Ask for the nearest number of months from 2000-01-01 to 9999-01-01. Adding 95,988 months lands on that exact date, but dividing by 30.44 days per month underestimates the count by roughly ten months. Considering only the estimate and its immediate neighbors cannot recover the exact value.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/schedule.ts
- size: function
- cause: fixed average month length drifts beyond the one-month search radius
- confidence: sure

## An exclusion-list edit can be mistaken for a no-op when a date contains a comma
- where: packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)
- scenario: With dateFormat YYYY[,]MM-DD and excludes set to the single date 2026,01-05, call setGanttExcludes with two entries, 2026 and 01-05. Neither new entry is a date and the holiday should be removed, but the setter returns the original chart because the comma-joined arrays match.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/structure.ts
- size: line
- cause: comma-joined array comparison loses element boundaries
- confidence: sure

## The exclusions field splits a single valid date containing a comma
- where: packages/plot/src/gantt/schema.ts:96 (ganttSchema)
- scenario: With dateFormat YYYY[, ]MM-DD and one exclusion 2026, 01-05, the Excludes field displays that exact text. Submitting it splits the valid date into two invalid entries, so January 5 is no longer excluded. The field should round-trip a valid exclusion in the chart's format.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/schema.ts
- size: function
- cause: unescaped list delimiter can also occur in the chart's date format
- confidence: sure

## A timed day-duration task can consume excluded weekend hours
- where: packages/plot/src/gantt/schedule.ts:83 (endAfter)
- scenario: Start a 1d task on Friday 2026-01-09 at noon with dateFormat YYYY-MM-DD HH:mm and weekends excluded. The loop tests Friday noon once and returns Saturday noon, counting 12 hours that fall on an excluded date. With one day of eligible time, the remaining 12 hours should run on Monday and the task should end Monday at noon.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schedule.ts
- size: function
- cause: exclusion checks are spaced 24 hours from the start instead of splitting at UTC day boundaries
- confidence: sure

## A zero-width today marker becomes a visible two-pixel line
- where: packages/plot/src/gantt/compile.ts:56 (todayStroke)
- scenario: For a chart spanning the current instant, set todayMarker to stroke-width:0. The parser reads the explicit zero and replaces it with the default width of two, so a marker styled to have no visible stroke is still drawn.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/compile.ts
- size: line
- cause: width validation treats zero as a missing or invalid declaration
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
