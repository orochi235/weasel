## Changing the date format can silently move tasks and exclusions
- where: packages/plot/src/gantt/structure.ts:164 (setGanttDateFormat)
- scenario: Switch a chart with explicit 2026-12-23 task dates to MM-DD using the Date format field. The rewritten 12-23 parses in 1970, moving tasks and any rewritten exclusions. A format change that cannot preserve the dates should fail without modifying the chart.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unchecked format conversion
- confidence: sure

## A fitted axis with one tick loses the time unit for dragging
- where: packages/plot/src/gantt/axis.ts:40 (fitGanttAxis)
- scenario: Use a 01:00–13:00 chart with minute-precision dates and axis labels measuring 140 px in a 200 px chart. The 6-hour candidate has ticks at 06:00 and 12:00 whose labels cannot fit together, so the 12-hour candidate with only a noon tick fits. Its gap becomes zero and dragging snaps by minutes, although the selected axis interval is in hours.
- evidence: read
- severity: medium
- fix: packages/scale/src/time.ts
- size: design
- cause: inferring interval from visible tick pairs
- confidence: sure

## Standard 12-hour Day.js dates are rejected
- where: packages/plot/src/gantt/dates.ts:4 (partsOf)
- scenario: Import a Gantt using dateFormat YYYY-MM-DD hh:mm A and task dates 2026-01-05 09:00 AM and 2026-01-05 01:00 PM. The parser expects literal hh and A, so the start falls back to the chart anchor and the end collapses to the start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing 12-hour and meridiem tokens
- confidence: sure

## An undated month-day chart always starts on December 31
- where: packages/plot/src/gantt/schedule.ts:158 (todayIn)
- scenario: On June 15, 2026, add the default previous-start task to an empty chart with dateFormat MM-DD. The formatter clamps the real instant to the end of 1970 and writes 12-31. The task starts on December 31 instead of June 15 on the chart's reference calendar.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/dates.ts
- size: function
- cause: clamping today to the reference year before projecting its calendar fields
- confidence: sure

## Long task names extend past the chart edge
- where: packages/plot/src/gantt/compile.ts:137 (labelPlace)
- scenario: At 300 px chart width, a task name measuring 350 px cannot fit inside or alongside its bar. The fallback anchors it at the timeline's left edge and emits it at full width, so it spills past the chart even though the fallback is meant to keep the label inside.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positioning without constraining label width
- confidence: sure

## Resizing a date end can write a date earlier than its start
- where: packages/plot/src/gantt/edit.ts:36 (endDateAt)
- scenario: In a YY-MM-DD chart, a task dated 68-12-31 runs for two days, and a following task has a written date end. Drag the following task's end later. Its start is in 2069, so neither it nor the requested end is writable. The first formatting pass clamps to 2068-12-31 and the retry advances to 2069-01-01, only to clamp back to 2068-12-31. The edit stores that invalid end instead of rejecting the change.
- evidence: read
- severity: low
- fix:
- size: line
- cause: retry result is accepted without checking the start bound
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
