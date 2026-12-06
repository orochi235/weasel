## A long section heading pushes the timeline outside the chart
- where: packages/plot/src/gantt/compile.ts:66 (compileGantt)
- scenario: A 300 px chart has a section heading measuring 350 px. The full heading width is reserved before the plot, and right is forced to at least left + 1. The entire timeline ends up outside the 300 px box instead of retaining room for the tasks inside it.
- evidence: read
- severity: medium
- size: function
- cause: unbounded section gutter
- confidence: sure

## Task labels can lose nearly all their text at the chart's left edge
- where: packages/plot/src/gantt/compile.ts:131 (taskMarks)
- scenario: A task begins at the timeline's left edge and fills the timeline in a narrow chart. If its name is wider than the bar, it fits neither inside nor after. The fallback right-aligns the name just before the bar, leaving only the chart padding for text even though the entire bar width could display part of the name.
- evidence: read
- severity: medium
- size: function
- cause: unchecked space before the bar
- confidence: sure

## Common Day.js date formats fail to read their dates
- where: packages/plot/src/gantt/dates.ts:3 (partsOf)
- scenario: With dateFormat 'DD MMM YYYY' and start '15 Jan 2026', the tokenizer reads MMM as MM followed by M, so the date fails and scheduling falls back to the chart's first date. The public dateFormat option advertises Day.js tokens, in which MMM is an abbreviated month name.
- evidence: read
- severity: medium
- size: design
- cause: incomplete Day.js token grammar
- confidence: sure

## Adjacent unpadded date fields can write dates that read back differently
- where: packages/plot/src/gantt/dates.ts:58 (parseGanttDate)
- scenario: With dateFormat 'YYYYMD', November 1, 2026 and January 11, 2026 both write as '2026111'. The greedy parser reads both as November 1, so setting a task to January 11 stores November 1. The editor needs to reject ambiguous formats or prevent a date edit from writing a different instant.
- evidence: read
- severity: low
- size: design
- cause: ambiguous variable-width field encoding
- confidence: sure

## Hour snapping changes the minutes of a task during a move
- where: packages/plot/src/gantt/editor.ts:43 (ganttEditor.drag)
- scenario: In a chart using 'HH:mm', drag a task originally at 17:49 straight down or a tiny distance horizontally. Its handle maps back to 17:49 or close to it, but the proposal writes 18:00. Short charts spanning a few minutes can have no editable time inside the displayed domain. Snapping should accommodate the precision of the date format.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/compile.ts, packages/plot/src/gantt/dates.ts
- size: design
- cause: snap granularity stops at hours
- confidence: sure

## Changing the date format in settings silently reschedules existing tasks
- where: packages/plot/src/gantt/structure.ts:144 (setGanttSetting)
- scenario: Change Date format from the default to 'DD/MM/YYYY' on a populated chart with written starts, ends and date exclusions. Only the format changes. Existing ISO date strings no longer parse, so tasks fall back to the first date or today, explicit ends can collapse, and holiday exclusions disappear. The setting needs to preserve the dates or reject an incompatible change.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schema.ts
- size: design
- cause: shared date format changes without migrating its values
- confidence: sure

## A task outside a dependency cycle can start before its predecessor ends
- where: packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)
- scenario: A starts 'after a b' and lasts 1d. B starts January 1 and lasts 10d. C starts after A. Resolving A's self-reference first caches A's end as January 2 using the cycle fallback. A then starts January 11 after B, and the final span clamps A's end to January 11, while C still starts January 2. Even with a cycle fallback, C should follow the same end the schedule reports for A.
- evidence: read
- severity: medium
- size: design
- cause: end repaired after dependency values are cached
- confidence: sure

## Fractional day durations can run into excluded days
- where: packages/plot/src/gantt/schedule.ts:83 (endAfter)
- scenario: With weekends excluded, a 0.75d task starting Friday at noon ends Saturday at 06:00. The loop samples Friday noon and never reaches its next sample, Saturday noon. Eighteen hours in allowed days should end Monday at 06:00.
- evidence: read
- severity: medium
- size: function
- cause: exclusion checks are spaced from the start rather than day boundaries
- confidence: sure

## Long durations silently stop skipping excluded days
- where: packages/plot/src/gantt/schedule.ts:82 (endAfter)
- scenario: With weekends excluded, a 100,001d duration starting on a Monday ends 100,001 calendar days later, while 100,000d ends 139,998 calendar days later. Increasing the duration by one day moves the end earlier by decades. The duration should remain increasing and honor exclusions on both sides of the threshold.
- evidence: read
- severity: low
- size: design
- cause: length threshold switches to a different calendar
- confidence: sure

## A weekly duration resize can cross the walk cutoff after rounding
- where: packages/plot/src/gantt/schedule.ts:100 (ganttDurationBetween)
- scenario: With weekends excluded, drag a weekly task to an end 140,000 calendar days after a Monday start. The inverse counts 100,000 working days and rounds to 14,286 weeks, or 100,002 days. The forward calculation skips exclusion handling for that amount and renders the task ending 100,002 calendar days out instead of near the dragged endpoint.
- evidence: read
- severity: low
- size: function
- cause: cutoff checked before rounding to weeks
- confidence: sure

## A duration resize can change a fractional value with no horizontal movement
- where: packages/plot/src/gantt/editor.ts:47 (ganttEditor.drag)
- scenario: A user grabs the end of a task lasting 1.5h and drags vertically while keeping the original x coordinate. The proposal sends the unchanged end through whole-unit rounding and writes a different duration. Whole-unit rounding is part of changing the end, but a drag that never changes the time should retain 1.5h.
- evidence: read
- severity: medium
- size: function
- cause: proposal rounds before detecting an unchanged end
- confidence: sure

## A date end can be written before the task's resolved start
- where: packages/plot/src/gantt/edit.ts:44 (setGanttEndDay)
- scenario: With the default date format, B starts after A, a task that ends January 5 at noon after a 12h duration. Drag B's explicit date end earlier than its start. The code clamps the instant to noon and then writes '2026-01-05', which reads as midnight, earlier than B's start. Rendering conceals the invalid edit by clamping the span again.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/dates.ts
- size: function
- cause: clamp applied before date precision is lost
- confidence: sure

## The Start column clears dependencies for non-text values
- where: packages/plot/src/gantt/schema.ts:68 (Start column setter)
- scenario: A schema client submits false or 0 for a task whose start is 'after build'. The setter treats the wrong type as empty text and replaces the dependency with 'previous'. Comparable fields, including End, ignore values of the wrong type.
- evidence: read
- severity: low
- size: line
- cause: wrong-type and blank inputs share a fallback
- confidence: sure

## The End column can turn a formatted date into a duration
- where: packages/plot/src/gantt/schema.ts:78 (End column setter)
- scenario: Set dateFormat to 'D[d]' and have a task end on the date written '15d'. The End getter displays '15d', but committing that same text runs parseGanttEnd first and replaces the date with a 15-day duration. A recognized duration bypasses the date check entirely.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/text.ts
- size: design
- cause: date and duration grammar overlap
- confidence: sure

## The Excludes field cannot round-trip dates containing commas
- where: packages/plot/src/gantt/schema.ts:96 (Excludes field setter)
- scenario: An exclusion written '2026,01,05' in dateFormat 'YYYY,MM,DD' is valid and the field displays it verbatim. Add 'weekends' in the same field and commit. The old date is split into '2026', '01', and '05', none of which parses under that format, so January 5 stops being excluded.
- evidence: read
- severity: low
- size: design
- cause: unescaped list delimiter also allowed inside values
- confidence: sure

## The exclusions setter ignores a change between distinct lists
- where: packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)
- scenario: With dateFormat 'YYYY,MM,DD', replace excludes ['2026', '01', '05'] with ['2026,01,05'] using the public setter. The old entries exclude nothing and the new entry should exclude January 5. Both join to the same string, so the setter returns the old data.
- evidence: read
- severity: low
- size: line
- cause: lossy joined-string equality
- confidence: sure

## Setting tags cannot normalize equivalent existing tags
- where: packages/plot/src/gantt/structure.ts:132 (setGanttTaskTags)
- scenario: A loaded task carries ['milestone', 'done', 'done']. Call setGanttTaskTags with ['done', 'milestone']. The setter promises a fixed order and one copy per tag, but compares two already-normalized projections and returns the original order and duplicate.
- evidence: read
- severity: low
- size: line
- cause: equality ignores the stored representation
- confidence: sure

## Epoch formatting emits values its own parser rejects
- where: packages/plot/src/gantt/dates.ts:105 (formatGanttDate)
- scenario: A chart using 'x' can load a start written '1000000000000000000000'. Formatting that same instant writes '1e+21', which the integer-token parser rejects. A subsequent date edit can turn the stored start into an unreadable date that falls back to today.
- evidence: read
- severity: low
- size: function
- cause: exponent output conflicts with the epoch token grammar
- confidence: sure

## Today marker widths of zero revert to the default width
- where: packages/plot/src/gantt/compile.ts:56 (todayStroke)
- scenario: With today in the domain, apply todayMarker 'stroke-width:0px'. This requests a zero-width stroke, but the chart draws the default two-pixel line because zero is treated as an invalid width.
- evidence: read
- severity: low
- size: line
- cause: zero excluded by the width fallback
- confidence: sure

## A duration overflow is accepted and then rendered as zero length
- where: packages/plot/src/gantt/text.ts:41 (parseGanttEnd)
- scenario: Import a duration containing 309 nines followed by 'd'. The parser returns a duration with amount Infinity and the End field accepts it. Scheduling interprets it as zero and the formatter displays 'Infinityd', which the same parser classifies as a date. Overflow should be rejected at the duration input boundary.
- evidence: read
- severity: low
- size: function
- cause: decimal conversion lacks a finite check
- confidence: sure

## Moving an undated task in a time-only chart sends it to 1970
- where: packages/plot/src/gantt/edit.ts:29 (setGanttStartDay)
- scenario: A new chart uses 'HH:mm' and contains two default tasks with previous starts and day durations. Its timeline initially begins today. Drag the second task by an hour. Its proposed instant is still near today, but the formatter clamps it to the last instant of 1970 and writes '23:59'. Scheduling parses that as January 1, 1970 at 23:59 and also reanchors the first task to 1970.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/schedule.ts, packages/plot/src/gantt/dates.ts
- size: design
- cause: implicit schedule anchor lies outside the format's representable dates
- confidence: sure

## Long axis formats produce overlapping and off-chart tick labels
- where: packages/plot/src/gantt/compile.ts:94 (compileGantt)
- scenario: Render a week-long schedule in a 300 px chart with axisFormat '%A, %B %d'. Daily labels can measure more than twice the tick separation, and the labels at the domain edges are centered only 12 px from the sides if there are no section headings. The compiler uses the default tick count and measures only the label height when deciding the layout, so text overlaps and extends outside the chart.
- evidence: read
- severity: medium
- size: function
- cause: tick spacing and margins ignore formatted label width
- confidence: sure

## Today marker styles silently discard dash and opacity settings
- where: packages/plot/src/gantt/compile.ts:48 (todayStroke)
- scenario: Set todayMarker to 'stroke:#0f0;stroke-dasharray:4 2;opacity:0.5' while today is in the domain. The chart renders a fully opaque solid green line, although the public setting accepts the marker style as written and the plot stroke model supports dash and paint opacity.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: function
- cause: style reduced to color and width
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

<!-- done: 23 findings, files read: 9 -->
