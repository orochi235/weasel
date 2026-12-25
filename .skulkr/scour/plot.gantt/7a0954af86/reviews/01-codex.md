## A single visible time tick loses the axis's snap unit
- where: packages/plot/src/gantt/axis.ts:40 (fitGanttAxis)
- scenario: On a narrow chart spanning October through March with a day-level date format, make the axis labels wide enough that the quarterly ticks crowd. If the one-count trial fits with its single January tick, it wins and reports a zero tick gap. Task moves then snap to days even though the selected time interval is measured in calendar months or years.
- evidence: read
- severity: medium
- fix: packages/scale/src/time.ts, packages/plot/src/gantt/dates.ts
- size: design
- cause: tick unit inferred from visible tick differences
- confidence: sure

## Changing the date format can silently reschedule tasks
- where: packages/plot/src/gantt/structure.ts:166 (setGanttDateFormat)
- scenario: In the Date format field change YYYY-MM-DD HH:mm to YYYY-MM-DD on a chart with a 14:00 start and a two-hour duration. The rewrite saves midnight as the start and moves its dependents as well, despite the operation promising to keep tasks in place. An unrepresentable instant needs to be detected before applying the change.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schema.ts
- size: function
- cause: unchecked lossy date-format conversion
- confidence: sure

## A format with day suffixes can reinterpret durations as dates
- where: packages/plot/src/gantt/text.ts:35 (parseGanttEnd)
- scenario: With dateFormat D[d], a one-day duration displays as 1d in the task table. Entering the displayed text into the End setter yields an explicit date, January 1, 1970. A task starting January 10 then has a zero-length span. The same text has two meanings with no way to preserve the duration through that field.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schema.ts
- size: design
- cause: date and duration share an ambiguous text representation
- confidence: sure

## Editing the Excludes field splits dates that contain commas
- where: packages/plot/src/gantt/schema.ts:100 (ganttSchema)
- scenario: With dateFormat MMMM D, YYYY, enter September 3, 2026 in Excludes. The field splits it into September 3 and 2026, neither of which parses in that format. A one-day task starting September 3 runs on the holiday. The same full date works when passed as one GanttData.excludes entry.
- evidence: read
- severity: medium
- size: design
- cause: list delimiter also occurs in supported date formats
- confidence: sure

## A short task bar has no reachable move region
- where: packages/plot/src/gantt/editor.ts:36 (ganttEditor.handle)
- scenario: On a 400 px timeline covering a year, a one-day task occupies about 1 px. Every point in its move box is within the six-screen-pixel resize target at the default zoom. The handle layer prefers point handles, so horizontal dragging anywhere on the bar changes its duration and the user cannot move its start directly.
- evidence: read
- severity: medium
- fix: packages/plot/src/editing/handleLayer.ts
- size: design
- cause: resize hit region covers the entire move target
- confidence: sure

## Long task labels still run past the chart in the fallback placement
- where: packages/plot/src/gantt/compile.ts:137 (labelPlace)
- scenario: Fit a chart into a 300 px panel with a named section using half the available width, and give a task an ordinary descriptive name measuring 300 px. There is no room inside or beside the bar. The fallback starts the full-width label at the left edge of the timeline, so a large part of the label lies beyond the chart.
- evidence: read
- severity: medium
- size: function
- cause: fallback constrains the label origin without fitting its text
- confidence: sure

## A sub-millisecond task can render without any time reference
- where: packages/plot/src/gantt/axis.ts:35 (fitGanttAxis)
- scenario: With dateFormat X, enter a task starting at epoch seconds 0.0001 and ending at 0.0003, as with a short timing trace. All five trials use a grid of at least 1 ms, so none supplies a tick in the domain, and the chart has no time labels. It needs a fallback label at an instant within the domain.
- evidence: read
- severity: low
- size: function
- cause: no fallback tick
- confidence: sure

## A 12-hour Day.js format cannot read ordinary AM and PM dates
- where: packages/plot/src/gantt/dates.ts:4 (partsOf)
- scenario: Set dateFormat to YYYY-MM-DD h:mm A and enter 2026-12-23 2:30 PM. The fields h and A are treated as literal characters, so the Start field silently declines the edit and the scheduler treats the same value in a loaded chart as an invalid date. The chart advertises Day.js tokens, under which this date is 14:30.
- evidence: read
- severity: medium
- size: function
- cause: missing hour and meridiem tokens
- confidence: sure

## Files read

packages/plot/src/gantt/axis.ts
packages/plot/src/gantt/compile.ts
packages/plot/src/gantt/dates.ts
packages/plot/src/gantt/decimal.ts
packages/plot/src/gantt/edit.ts
packages/plot/src/gantt/editor.ts
packages/plot/src/gantt/schedule.ts
packages/plot/src/gantt/schema.ts
packages/plot/src/gantt/structure.ts
packages/plot/src/gantt/text.ts
packages/plot/src/gantt/todayMarker.ts
packages/plot/src/gantt/types.ts
packages/plot/src/gantt/workdays.ts

<!-- done: 8 findings, files read: 13 -->
