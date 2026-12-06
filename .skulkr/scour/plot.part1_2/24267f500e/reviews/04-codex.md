## Common Day.js date formats cannot be read
- where: packages/plot/src/gantt/dates.ts:3 (partsOf)
- scenario: A schedule uses `DD MMM YYYY` with a start of `05 Jan 2026`, or `YYYY-MM-DD h:mm A` with a start of `2026-01-05 2:30 PM`. The scanner splits the month-name token into numeric month tokens and treats the 12-hour clock tokens as literals. The scheduler falls back to its first date instead of placing those tasks at their written dates.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: incomplete Day.js token support
- confidence: sure

## An hour snap can move a sub-hour task out of its entire timeline
- where: packages/plot/src/gantt/editor.ts:43 (ganttEditor.drag)
- scenario: A single task starts at `2026-01-05 09:15` in `YYYY-MM-DD HH:mm` and lasts 10m. Drag its move handle a little to the right. The pointer can indicate 09:16 but the edit writes 09:00, before even the original left edge. The hour snap makes small moves in either direction on this timeline impossible.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/compile.ts, packages/plot/src/gantt/dates.ts
- size: function
- cause: snap ignores date precision
- confidence: sure

## Large epoch dates are formatted as strings the parser rejects
- where: packages/plot/src/gantt/dates.ts:105 (formatGanttDate)
- scenario: With `dateFormat: 'x'`, a start of `1000000000000000000000` parses successfully. Formatting that instant, including when writing a start edit, generates `1e+21`, which the same parser rejects. The next schedule calculation substitutes its first date.
- evidence: read
- severity: low
- fix:
- size: function
- cause: scientific notation in epoch writer
- confidence: sure

## Narrow plots can lose the timeline to section headings
- where: packages/plot/src/gantt/compile.ts:66 (compileGantt)
- scenario: A 300px chart contains a section heading measured at 350px. The heading determines the left edge regardless of chart width, then the right edge is forced one pixel farther. Every task and time tick is outside the chart box, where the chart should reserve space for the timeline and constrain the heading.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: uncapped section column width
- confidence: sure

## A task label near the right edge can disappear past the left edge
- where: packages/plot/src/gantt/compile.ts:130 (taskMarks)
- scenario: In a 200px time area with no section names, a short bar starts 30px in and ends 80px in. A 130px task label fits neither inside nor on the right, so it is placed entirely to the left of the bar's start and its first 104px extend past the time area's left edge. The label should stay readable within the chart, for example by constraining its width.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked left-side label fallback
- confidence: sure

## Compiling a large schedule can exceed the engine's argument limit
- where: packages/plot/src/gantt/compile.ts:101 (compileGantt)
- scenario: Compile an imported schedule with 100,000 tasks. The scheduler uses its own stack, but the compiler spreads 200,000 task marks into one push call, exceeding the argument limit on engines such as V8 and throwing instead of returning marks.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded array spread into a call
- confidence: sure

## A date end edit can write a date before the task starts
- where: packages/plot/src/gantt/edit.ts:45 (setGanttEndDay)
- scenario: A preceding task ends at noon on January 5, and the next task starts after it and has a date end. With `YYYY-MM-DD`, dragging the date end back before the start clamps to January 5 at noon but writes `2026-01-05`, which parses as midnight. The bar is clamped visually to noon while its stored end is still before its start, contrary to the edit's contract.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: clamp before date precision loss
- confidence: sure

## Resizing across excluded days can pick the farther end
- where: packages/plot/src/gantt/schedule.ts:92 (ganttDurationBetween)
- scenario: With weekends excluded, drag the end of a day-duration task that starts Friday January 9, 2026 to Monday January 12. The inverse counts one working day and saves an end on Saturday January 10. Two working days would end on Tuesday January 13, one day from the requested point instead of two. The end edit promises the nearest whole duration.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rounds calendar span before comparing achievable ends
- confidence: sure

## An intraday start lets a day duration run through excluded hours
- where: packages/plot/src/gantt/schedule.ts:83 (endAfter)
- scenario: A task starts Friday January 9, 2026 at noon, runs for 1d, and excludes weekends. The loop samples Friday noon and ends the task Saturday noon, counting twelve hours on Saturday. Skipping Saturday and Sunday would end it Monday noon.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exclusion checks aligned to the task instead of UTC day boundaries
- confidence: sure

## A dependent outside a cycle can start before its predecessor
- where: packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)
- scenario: In document order, A starts after B, B starts after A, and C starts after A. All three have one-day durations. Resolving A's start first caches A's end at baseline plus one day while A's start is still on the stack. A eventually starts at baseline plus two days and its displayed end is clamped to that same date, but C reads the cached earlier end and starts before A. The cycle fallback should produce one resolved end for display and downstream dependencies.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cached fallback end differs from published end
- confidence: sure

## The Excludes field splits dates that contain a literal comma
- where: packages/plot/src/gantt/schema.ts:96 (ganttSchema)
- scenario: A chart uses `D M[,] YYYY` and excludes `5 1, 2026`. Append `, weekends` to the Excludes field. The field splits the existing date into `5 1` and `2026`, neither of which the scheduler reads. January 5 stops being excluded while weekends are added.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambiguous comma-delimited list encoding
- confidence: sure

## Distinct exclusion arrays can compare equal
- where: packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)
- scenario: With `D M[,]YYYY`, replace `['5 1', '2026']` with `['5 1,2026']`. The replacement is a valid January 5 exclusion and the old entries are unreadable, but both arrays join to the same string and the setter discards the update.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lossy joined-string equality
- confidence: sure

## A non-text Start value erases the task's date or dependency
- where: packages/plot/src/gantt/schema.ts:68 (TASK_COLUMNS Start setter)
- scenario: A host passes the valid PlotValue type `false` or a number to the Start column, for example during a pasted table edit. The value does not read as Start text, but the fallback parses an empty string and rewrites the start to follow the previous task. The column contract requires retaining the old value when the supplied value does not read.
- evidence: read
- severity: low
- fix:
- size: line
- cause: invalid value conflated with explicit empty text
- confidence: sure

## Setting tags leaves existing duplicates and noncanonical order in place
- where: packages/plot/src/gantt/structure.ts:132 (setGanttTaskTags)
- scenario: A task has tags `['crit', 'active', 'active']`. Setting its tags to `['active', 'crit']` returns the original task, leaving the duplicate and order intact even though the setter promises one copy of each tag in canonical order.
- evidence: read
- severity: low
- fix:
- size: line
- cause: old tags normalized before equality check
- confidence: sure

## Duration parsing accepts overflow and silently produces a zero-length task
- where: packages/plot/src/gantt/text.ts:41 (parseGanttEnd)
- scenario: Paste a duration consisting of 309 nines followed by `d`. It matches the duration pattern and yields Infinity, which the End column accepts. Scheduling treats the non-finite amount as zero, and reopening the field displays `Infinityd`, which the same parser cannot read. The invalid duration should be rejected on input.
- evidence: read
- severity: low
- fix: packages/plot/src/gantt/schema.ts
- size: line
- cause: unchecked numeric conversion
- confidence: sure

## Today marker styles silently drop opacity
- where: packages/plot/src/gantt/compile.ts:55 (todayStroke)
- scenario: A chart covering the current instant sets `todayMarker: 'stroke:#0f0,stroke-width:5px,opacity:0.5'`. The line takes the color and width but is drawn fully opaque despite the explicit opacity declaration.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/paths.ts
- size: function
- cause: marker style reduced to color and width
- confidence: sure

## A drag can change the task date while the preview stays at the same x position
- where: packages/plot/src/gantt/editor.ts:42 (ganttEditor.drag)
- scenario: Drag the only task in a chart one day to the right. The proposal maps the pointer using the axis captured at press, but the preview recompiles with a domain beginning at the newly written date. The task's left edge remains at the same pixel throughout the drag while the dates beneath it change, so the preview never shows the task following the pointer.
- evidence: read
- severity: medium
- fix: packages/plot/src/gantt/compile.ts, packages/plot/src/editing/dragAction.ts
- size: design
- cause: drag and preview use different time domains
- confidence: sure

## Fractional Unix seconds can lose a millisecond when read
- where: packages/plot/src/gantt/dates.ts:66 (parseGanttDate)
- scenario: With `dateFormat: 'X'`, formatting the instant 1001ms produces `1.001`. Parsing multiplies its binary approximation by 1000 and returns 1000.9999999999999. Converting that result to a Date truncates it to 1000ms, so a millisecond-resolution axis label shows the previous millisecond.
- evidence: read
- severity: low
- fix:
- size: function
- cause: floating-point conversion before integral millisecond handling
- confidence: sure

## Bold section headings are measured with the regular face
- where: packages/plot/src/gantt/compile.ts:66 (compileGantt)
- scenario: Register regular and bold faces for the chart font and use a heading whose bold advance exceeds its regular advance by more than 8px. The section column is sized using the regular face, but the heading is drawn in bold starting 8px into the column. The rendered heading crosses into the time area, where it can collide with task marks.
- evidence: read
- severity: low
- fix: packages/plot/src/marks/text.ts, packages/plot/src/measure.ts, packages/plot/src/theme.ts
- size: design
- cause: measurement omits the heading's font weight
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

<!-- done: 19 findings, files read: 9 -->
