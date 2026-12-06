## Task labels can fall entirely outside a chart with free space over the bar
- where: packages/plot/src/gantt/compile.ts:131 (taskMarks)
- scenario: A single task spans the time domain and its label is slightly wider than the bar at the current chart width → neither the inside nor the right test passes, so the label is right-aligned before the left plot edge and most or all of it lies outside the chart. The label should remain visible within the chart, with truncation if necessary.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: left fallback does not check available width
- confidence: sure

## Common Day.js input formats silently fall back to the wrong dates
- where: packages/plot/src/gantt/dates.ts:3 (partsOf)
- scenario: Use the declared Day.js date format `MMM D, YYYY` with `Jan 5, 2026`, or `YYYY-MM-DD h:mm A` with a 12-hour time → the first expands into adjacent numeric month tokens and the second treats `h` and `A` as literals. Scheduling falls back to its first date even though the supplied date matches its format.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: token scanner only implements a numeric subset of the declared input grammar
- confidence: sure

## Moving a task can store a date that parses as a different instant
- where: packages/plot/src/gantt/dates.ts:98 (formatGanttDate)
- scenario: Use `MM-DD HH:mm` with a task beginning December 31 at 23:00 and a three-hour duration → moving the start to a visible January 1 slot in 1971 writes December 31 at 23:59 because the formatter clamps to 1970 before writing. The edit should communicate or enforce the format's representable range before offering the target.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/editor.ts, packages/plot/src/gantt/edit.ts
- size: design
- cause: editor offers dates beyond the format's representable range
- confidence: sure

## Tasks after a cycle can start before their predecessor's displayed end
- where: packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)
- scenario: Put A after B and B after A, both with a one-day duration, followed by C after A, with Jan 1 as the fallback date → the resolver caches A's end as Jan 2 when it cuts the cycle at A's start. A's start later becomes Jan 3, and the displayed end is clamped to Jan 3, but C still starts on Jan 2. A dependency outside the cycle should use the same end the schedule returns for its predecessor.
- evidence: read
- severity: medium
- fix: —
- size: design
- cause: end normalization occurs after dependent nodes have consumed the cached end
- confidence: sure

## Changing Date format invalidates all dates already entered in the table
- where: packages/plot/src/gantt/schema.ts:90 (ganttSchema)
- scenario: Enter tasks with ISO start and end dates and an ISO holiday exclusion, then change Date format to `DD/MM/YYYY` → the field accepts the change while retaining every old string. Starts fall back, date ends collapse to starts, and the holiday is ignored. The table should migrate those values or prevent the destructive setting change.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/structure.ts
- size: design
- cause: date format changes independently of the data it decodes
- confidence: sure

## A malformed Start table value silently removes the task's start constraint
- where: packages/plot/src/gantt/schema.ts:68 (TASK_COLUMNS start setter)
- scenario: A schema consumer passes a numeric spreadsheet cell or boolean to the Start setter for a task with an explicit date or dependency → `textOf` returns undefined, which becomes an empty string and replaces the start with `previous`. The wrong value type should leave the task intact, as the End setter does.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: type mismatch and intentional blank use the same fallback
- confidence: sure

## Exclusion dates containing commas split into separate entries
- where: packages/plot/src/gantt/schema.ts:96 (ganttSchema excludes setter)
- scenario: Use `YYYY[,]MM-DD` and enter `2026,01-05` as a holiday in Excludes → the setter saves `2026` and `01-05`, neither of which the scheduler reads as a date. A holiday valid in the chart's date format should be expressible in the table.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: list delimiter can also be part of a valid date
- confidence: sure

## Exclusion updates can be silently discarded when the arrays share joined text
- where: packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)
- scenario: With `YYYY[,]MM-DD`, repair saved exclusions `['2026', '01-05']` via the collection setter by passing `['2026,01-05']` → both arrays join to the same text and the valid holiday is discarded. The comparison should preserve element boundaries.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: delimiter-joined equality loses array boundaries
- confidence: sure

## Setting the same tags leaves duplicate or unordered tags in stored data
- where: packages/plot/src/gantt/structure.ts:131 (setGanttTaskTags)
- scenario: Import or construct a task tagged `['crit', 'done', 'crit']`, then call the documented normalizing setter with `['done', 'crit']` → it returns the original object, leaving the repeated tag and original order. The setter should return the canonical tag sequence.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: the old array is canonicalized before checking whether it needs canonicalizing
- confidence: sure

## Overlarge decimal durations are accepted as tasks with no duration
- where: packages/plot/src/gantt/text.ts:41 (parseGanttEnd)
- scenario: A generated or pasted duration consisting of 310 decimal digits followed by `d` matches the regex and becomes an infinite amount → the table accepts it as a duration and scheduling treats it as zero. It should be rejected instead of silently collapsing the task.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: regex validates shape before an unchecked numeric conversion
- confidence: sure

## Negative epoch fractions and large epoch dates can format into unreadable text
- where: packages/plot/src/gantt/dates.ts:105 (formatGanttDate)
- scenario: Read `-0.0000001` with format `X` or a 22-digit epoch millisecond integer with format `x`, then format the result with the same format → JavaScript emits exponent notation and the corresponding parser requires plain digits. A writable date should read back under the same format.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: epoch formatter can emit exponents outside the epoch parser grammar
- confidence: sure

## An empty section can push every visible task out of the chart
- where: packages/plot/src/gantt/compile.ts:66 (compileGantt)
- scenario: Add a long-named section and move its last task into another section in a narrow chart → the empty section is skipped when drawing rows, but its name still reserves gutter width. If it measures wider than the chart, the axis and every task are placed beyond the right edge. Hidden section labels should consume no gutter.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: gutter measurement includes hidden sections
- confidence: sure

## A formatted end date can be silently converted into a duration
- where: packages/plot/src/gantt/schema.ts:78 (TASK_COLUMNS end setter)
- scenario: Use `HH[h]` for an hourly schedule and store a date end of `09h` on a task starting at `08h` → reading the End cell and submitting its displayed value changes the end from 09:00 to a nine-hour duration ending at 17:00. The same collision prevents entering a date end in that format through the table.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/text.ts
- size: design
- cause: end text syntax overlaps date strings without a disambiguation mechanism
- confidence: sure

## A drag back to the original position detaches an unchanged dependent task
- where: packages/plot/src/gantt/editor.ts:44 (ganttEditor.drag)
- scenario: Drag a task with an `after` start away from its original position and back before releasing, or move it horizontally within its existing snap interval → the original start is turned into an explicit date, so the task stops following its predecessor even though its position never changed at commit. An unchanged proposed start should preserve the existing dependency.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: move proposal always materializes a date without checking resolved start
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

<!-- done: 14 findings, files read: 9 -->
