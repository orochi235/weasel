## Changing the date format can move tasks and exclusions
- where: packages/plot/src/gantt/structure.ts:160 (setGanttDateFormat)
- scenario: In the Date format field, change `YYYY-MM-DD` to `YYYY-MM` for a task starting on 2026-05-19 and an exclusion on 2026-05-20. Both become `2026-05` and resolve to May 1. The conversion should preserve the instants or reject a format that cannot represent them.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schema.ts
- size: function
- cause: unchecked lossy date conversion
- confidence: sure

## A longer fractional month duration can finish earlier
- where: packages/plot/src/gantt/schedule.ts:57 (addMonths)
- scenario: Enter a January 31, 2026 start and an end of `0.99M` in the task table. The end lands on March 1 at 16:48 UTC. Increasing the duration to `1M` moves the end back to February 28 at midnight. A larger duration from the same start should finish later.
- evidence: read
- severity: medium
- size: function
- cause: fixed 30-day fraction crosses a shorter calendar-month step
- confidence: sure

## The today marker loses comma-separated dash lengths
- where: packages/plot/src/gantt/todayMarker.ts:10 (todayStroke)
- scenario: Set Today marker to `stroke-dasharray:5,3;stroke:#f00`. The style splitter discards the second length as a standalone fragment. The marker uses a 5-on, 5-off dash instead of 5-on, 3-off.
- evidence: read
- severity: low
- size: function
- cause: declaration delimiters also split property values
- confidence: sure

## 12-hour Day.js dates fail to parse
- where: packages/plot/src/gantt/dates.ts:4 (parseGanttDate)
- scenario: Import a Gantt with `dateFormat YYYY-MM-DD h:mm A` and tasks starting at `2026-05-19 3:00 PM` and `2026-05-20 3:00 PM`. Both starts fall back to the schedule anchor because the parser treats `h` and `A` as literal characters. The dates should resolve to 15:00 UTC on their respective days.
- evidence: read
- severity: medium
- size: function
- cause: missing 12-hour and meridiem tokens
- confidence: sure

## An oversized axis label can push the entire timeline beyond the chart
- where: packages/plot/src/gantt/axis.ts:37 (fitGanttAxis)
- scenario: Put a date-only task on a 120 px wide chart and use a verbose axis format whose first tick at the domain start measures 240 px. On the one-day domain the candidate grids contain that starting tick. Label thinning retains it even when it cannot fit. The left timeline endpoint rises to 132 px (12 px padding plus half the label width) and the right endpoint is forced to at least 133 px. The timeline and task should stay in the chart when a label cannot fit.
- evidence: read
- severity: medium
- fix: packages/plot/src/axisLabels.ts
- size: function
- cause: label fitting accepts an infeasible single label
- confidence: sure

## A single visible candidate tick loses the snap unit of its time grid
- where: packages/plot/src/gantt/axis.ts:40 (fitGanttAxis)
- scenario: Use an epoch-millisecond chart spanning 1,000 through 9,000 ms on a narrow canvas where a pair of labels does not fit. The smaller candidate counts use a 5-second grid with just the 5,000 ms tick inside this domain. Selecting that grid reports a zero gap and makes the move drag snap to 1 ms. The chosen grid uses seconds, so the drag should snap to seconds.
- evidence: read
- severity: low
- fix: packages/scale/src/time.ts, packages/plot/src/gantt/compile.ts, packages/plot/src/gantt/dates.ts
- size: design
- cause: snap unit inferred from adjacent in-domain ticks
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

<!-- done: 6 findings, files read: 13 -->
