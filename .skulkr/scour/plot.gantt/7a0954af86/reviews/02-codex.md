## Comma-separated today-marker dash lengths lose every length after the first
- where: packages/plot/src/gantt/todayMarker.ts:10 (todayStroke)
- scenario: Use `stroke-dasharray: 5, 2; stroke: red`. The declaration splitter discards the bare `2`, and the odd-length expansion produces [5, 5] instead of [5, 2].
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/todayMarker.ts
- size: function
- cause: declaration separators also split dash lists
- confidence: sure

## A fitted axis with one tick loses its grid's drag precision
- where: packages/plot/src/gantt/axis.ts:40 (fitGanttAxis)
- scenario: Use epoch milliseconds (`dateFormat: 'x'`) on a narrow chart from 12:00:00 through 12:00:03. With room for one label, the count-one trial uses a five-second grid and contains only 12:00:00. The empty gap list passes 0 to ganttSnapFor, which chooses the one-millisecond field step. In contrast, a wider chart on the same domain retains multiple second-grid ticks and snaps by seconds. The narrow chart loses the chosen axis unit even though the scale knows its interval.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/axis.ts, packages/scale/src/time.ts
- size: design
- cause: tick precision inferred from adjacent visible ticks
- confidence: sure

## Common 12-hour date formats fail to parse or write
- where: packages/plot/src/gantt/dates.ts:4 (partsOf)
- scenario: Import a chart with `dateFormat YYYY-MM-DD h:mm A` and a start of `2026-12-23 2:30 PM`. The documented Day.js format should represent 14:30 UTC. The tokenizer treats h and A as literals, so scheduleGantt falls back to its first date and the table rejects the same start on edit.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/dates.ts
- size: design
- cause: missing hour and meridiem tokens
- confidence: sure

## Changing date format can silently move a valid date by months
- where: packages/plot/src/gantt/structure.ts:164 (setGanttDateFormat)
- scenario: Change a January 11, 2026 task from `YYYY-MM-DD` to `YYYYMD` in chart settings. The new start `2026111` parses as November 1, 2026 because the month capture is greedy. The setting promises to keep tasks in place, and the drag editor already rejects this exact ambiguity using exactGanttDate.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/structure.ts
- size: function
- cause: conversion never validates the formatted date
- confidence: sure

## A date-format edit can silently flatten timed tasks to midnight
- where: packages/plot/src/gantt/structure.ts:164 (setGanttDateFormat)
- scenario: Change from `YYYY-MM-DD HH:mm` to the default on a task explicitly scheduled from 09:00 to 17:00 on one day. Both values become the same midnight and the eight-hour bar collapses. A format change that cannot preserve the schedule needs to reject or disclose the loss.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/structure.ts
- size: function
- cause: conversion accepts lossy precision changes
- confidence: sure

## A date-shaped duration cell changes meaning when saved unchanged
- where: packages/plot/src/gantt/text.ts:36 (parseGanttEnd)
- scenario: With `D[d]` a task starting at `2d` and carrying a three-day duration displays `3d` in its End cell. Saving that displayed value makes it a date on January 3, 1970 and shortens the task to one day. The editor's formatted duration and date grammar share the same spelling.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/text.ts, packages/plot/src/gantt/schema.ts
- size: design
- cause: ambiguous serialization of end variants
- confidence: sure

## An empty section takes timeline width even though its heading is hidden
- where: packages/plot/src/gantt/compile.ts:54 (compileGantt)
- scenario: Move the last task out of a section with a long name using the Section column. The empty section has zero height and draws no heading, but its name is still measured when sizing the heading column. It can take half the available width away from the remaining tasks and axis.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/compile.ts
- size: line
- cause: heading width includes sections with no rendered rows
- confidence: sure

## A yearless month-day chart starts at the end of its only writable year
- where: packages/plot/src/gantt/schedule.ts:159 (todayIn)
- scenario: Set `dateFormat: 'MM-DD'` on a new chart and add two default one-day tasks with no explicit start. On December 23, 2026, formatting today clamps it to December 31, 1970. The first task starts there instead of the documented January 1, 1970 fallback, and the second starts in 1971, beyond the format's writable year. Dragging the second task forward cannot write its new day and can move it backward to December 31.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schedule.ts
- size: function
- cause: year clamping used to determine the fallback anchor
- confidence: sure

## Short task bars can only be resized with the pointer
- where: packages/plot/src/gantt/editor.ts:35 (ganttEditor.handle)
- scenario: On a dense months-wide chart, a one-day bar can be two pixels wide and eight pixels high at normal zoom. Every point on the bar is within six pixels of its right-edge midpoint. The end point's hit radius covers the complete bar, and createPlotHandleAffordance gives matching point handles priority over matching box handles. Every press on the bar takes the end handle, so the documented bar move is inaccessible.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/editor.ts, packages/plot/src/editing/handleLayer.ts
- size: design
- cause: resize hit area covers the entire move target
- confidence: sure

## A date end cannot advance past an unrepresentable date to the next writable one
- where: packages/plot/src/gantt/edit.ts:36 (endDateAt)
- scenario: With `YYYYMD`, let a prerequisite start on January 9, 2026 and last 12h. A dependent starts at noon on January 9 and ends on March 1. Drag its end before its start. The clamped instant formats to January 9, so endDateAt tries January 10, whose text `2026110` fails to read. The edit leaves the end on March 1 even though February 1 is writable and is the first writable date at or after the start.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/edit.ts, packages/plot/src/gantt/dates.ts
- size: function
- cause: end search stops at the first calendar step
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

<!-- done: 10 findings, files read: 13 -->
