# plot.gantt: saturation

Repeated blind reviews of the area `plot.gantt` (13 files, 1266 lines) at the frozen commit
`7a0954af86`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D38 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.24. `skulkr scour report plot.gantt` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.37 |    $0.05 |     1.5 |
|   2 | codex  |       10 |   4 |       11 |   6 |   5 |       12.8 |    1.8 |    14.1% | $0.40 |    $0.07 |     1.9 |
|   3 | codex  |        6 |   1 |       12 |   5 |   4 |       14.1 |    2.1 |    12.6% | $0.33 |    $0.09 |     1.6 |
|   4 | codex  |        6 |   2 |       14 |   7 |   2 |       23.2 |    9.2 |    21.0% | $0.37 |    $0.11 |     1.5 |
|   5 | codex  |        6 |   1 |       15 |   6 |   4 |       18.6 |    3.6 |    13.2% | $0.37 |    $0.12 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        11 |       50 |       87.4 |   37.4 |    19.9% |       – |
| all sources | Chao2     |        11 |       50 |        5.0 |   37.4 |    19.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Changing a Gantt chart's date format can move existing tasks and drop date exclusions.                                | packages/plot/src/gantt/structure.ts:144                         |     – |     0 | medium   |
| D2  | Hour snapping changes a task's minute component during a move.                                                        | packages/plot/src/gantt/editor.ts:43 (ganttEditor.drag)          |     – |     0 | medium   |
| D3  | A task label can disappear off the left edge of the chart.                                                            | packages/plot/src/gantt/compile.ts:131 (taskMarks)               |     – |     0 | medium   |
| D4  | Editing a large supported epoch timestamp writes a date that cannot be parsed.                                        | packages/plot/src/gantt/dates.ts:105 (formatGanttDate)           |     – |     0 | low      |
| D5  | Resizing onto an excluded-day gap can pick the farther endpoint.                                                      | packages/plot/src/gantt/schedule.ts:92 (ganttDurationBetween)    |     – |     0 | medium   |
| D6  | A circular dependency can turn a positive duration into a zero-width bar.                                             | packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)          |     – |     0 | medium   |
| D7  | Named-month Day.js dates are rejected and tasks fall back to the first date.                                          | packages/plot/src/gantt/dates.ts:3 (partsOf)                     |     – |     0 | medium   |
| D8  | A valid date-shaped task end is silently changed to a duration by the schema.                                         | packages/plot/src/gantt/schema.ts:78 (ganttSchema)               |     – |     0 | low      |
| D9  | A duration that overflows to Infinity is accepted and draws a zero-length task.                                       | packages/plot/src/gantt/text.ts:41 (parseGanttEnd)               |     – |     0 | low      |
| D10 | A whole-month resize can miss its exact target on long calendar spans.                                                | packages/plot/src/gantt/schedule.ts:105 (monthsBetween)          |     – |     0 | low      |
| D11 | An exclusion-list edit can be mistaken for a no-op when a date contains a comma.                                      | packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)      |     – |     0 | low      |
| D12 | The exclusions field splits a single valid date containing a comma.                                                   | packages/plot/src/gantt/schema.ts:96 (ganttSchema)               |     1 |     1 | medium   |
| D13 | A timed day-duration task can consume excluded weekend hours.                                                         | packages/plot/src/gantt/schedule.ts:83 (endAfter)                |     – |     0 | medium   |
| D14 | A zero-width today marker becomes a visible two-pixel line.                                                           | packages/plot/src/gantt/compile.ts:56 (todayStroke)              |     – |     0 | low      |
| D15 | Short task labels can overwrite the section heading.                                                                  | packages/plot/src/gantt/compile.ts:130 (taskMarks)               |     – |     0 | medium   |
| D16 | A task outside a dependency cycle can start before its predecessor's displayed end.                                   | packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)          |     – |     0 | medium   |
| D17 | Long-duration inversion counts exclusions that the forward calculation skipped.                                       | packages/plot/src/gantt/schedule.ts:98 (ganttDurationBetween)    |     – |     0 | low      |
| D18 | Setting matching task tags leaves duplicates and noncanonical ordering in place.                                      | packages/plot/src/gantt/structure.ts:132 (setGanttTaskTags)      |     – |     0 | low      |
| D19 | Clamping an edited task end can still store a date before the task starts.                                            | packages/plot/src/gantt/edit.ts:45 (setGanttEndDay)              |     – |     0 | medium   |
| D20 | Snapping to an hour can move a sub-hour task outside its entire timeline.                                             | packages/plot/src/gantt/editor.ts:43 (ganttEditor.drag)          |     – |     0 | medium   |
| D21 | Section headings can consume all available timeline width in a narrow plot.                                           | packages/plot/src/gantt/compile.ts:66 (compileGantt)             |     – |     0 | medium   |
| D22 | Compiling a large schedule can exceed the JavaScript engine's argument limit.                                         | packages/plot/src/gantt/compile.ts:101 (compileGantt)            |     – |     0 | low      |
| D23 | Setting Start to a non-text value erases the task's start date or dependency.                                         | packages/plot/src/gantt/schema.ts:68 (TASK_COLUMNS Start setter) |     – |     0 | medium   |
| D24 | The today marker ignores its configured opacity.                                                                      | packages/plot/src/gantt/compile.ts:55 (todayStroke)              |     – |     0 | low      |
| D25 | Dragging can change the task date while the preview stays at the same horizontal position.                            | packages/plot/src/gantt/editor.ts:42 (ganttEditor.drag)          |     – |     0 | medium   |
| D26 | Parsing fractional Unix seconds can lose one millisecond.                                                             | packages/plot/src/gantt/dates.ts:66 (parseGanttDate)             |     – |     0 | low      |
| D27 | The compiler measures bold section headings using the regular font face.                                              | packages/plot/src/gantt/compile.ts:66 (compileGantt)             |     – |     0 | low      |
| D28 | Adjacent unpadded date fields can produce dates that read back differently.                                           | packages/plot/src/gantt/dates.ts:58 (parseGanttDate)             |     – |     0 | low      |
| D29 | Long durations stop skipping excluded days once the forward walk reaches its cutoff.                                  | packages/plot/src/gantt/schedule.ts:82 (endAfter)                |     – |     0 | low      |
| D30 | Rounding a resized weekly duration can push it across the walk cutoff.                                                | packages/plot/src/gantt/schedule.ts:100 (ganttDurationBetween)   |     – |     0 | low      |
| D31 | Resizing a task without horizontal movement can change its fractional duration.                                       | packages/plot/src/gantt/editor.ts:47 (ganttEditor.drag)          |     – |     0 | medium   |
| D32 | Moving an undated task in a time-only chart sends it to 1970.                                                         | packages/plot/src/gantt/edit.ts:29 (setGanttStartDay)            |     – |     0 | medium   |
| D33 | Long axis date formats cause tick labels to overlap and extend outside the chart.                                     | packages/plot/src/gantt/compile.ts:94 (compileGantt)             |     – |     0 | medium   |
| D34 | The today marker ignores its configured dash style.                                                                   | packages/plot/src/gantt/compile.ts:48 (todayStroke)              |     – |     0 | low      |
| D35 | Formatting a negative fractional epoch timestamp can produce text that cannot be parsed.                              | packages/plot/src/gantt/dates.ts:105 (formatGanttDate)           |     – |     0 | low      |
| D36 | Dragging a dependent task back to its original position removes its dependency even though its position is unchanged. | packages/plot/src/gantt/editor.ts:44 (ganttEditor.drag)          |     – |     0 | medium   |
| D37 | A single visible time tick loses the axis's snap unit                                                                 | packages/plot/src/gantt/axis.ts:40 (fitGanttAxis)                |     1 |     4 | medium   |
| D38 | Changing the date format can silently reschedule tasks                                                                | packages/plot/src/gantt/structure.ts:166 (setGanttDateFormat)    |     1 |     5 | medium   |
| D39 | A date format with day suffixes can reinterpret durations as dates                                                    | packages/plot/src/gantt/text.ts:35 (parseGanttEnd)               |     1 |     3 | medium   |
| D40 | A short task bar has no reachable move region                                                                         | packages/plot/src/gantt/editor.ts:36 (ganttEditor.handle)        |     1 |     2 | medium   |
| D41 | Long task labels still run past the chart in the fallback placement                                                   | packages/plot/src/gantt/compile.ts:137 (labelPlace)              |     1 |     2 | medium   |
| D42 | A sub-millisecond task can render without any time reference on the axis                                              | packages/plot/src/gantt/axis.ts:35 (fitGanttAxis)                |     1 |     1 | low      |
| D43 | A 12-hour Day.js format cannot read ordinary AM and PM dates                                                          | packages/plot/src/gantt/dates.ts:4 (partsOf)                     |     1 |     5 | medium   |
| D44 | Comma-separated today-marker dash lengths lose every length after the first                                           | packages/plot/src/gantt/todayMarker.ts:10 (todayStroke)          |     2 |     3 | medium   |
| D45 | An empty section takes timeline width even though its heading is hidden                                               | packages/plot/src/gantt/compile.ts:54 (compileGantt)             |     2 |     2 | medium   |
| D46 | A yearless month-day chart starts at the end of its only writable year                                                | packages/plot/src/gantt/schedule.ts:159 (todayIn)                |     2 |     2 | medium   |
| D47 | A date end cannot advance past an unrepresentable date to the next writable one                                       | packages/plot/src/gantt/edit.ts:36 (endDateAt)                   |     2 |     1 | low      |
| D48 | Whole-second drag snapping overrides millisecond ticks for charts using fractional epoch seconds                      | packages/plot/src/gantt/dates.ts:64 (STEPS)                      |     3 |     1 | medium   |
| D49 | A longer fractional month duration can finish earlier than a shorter one                                              | packages/plot/src/gantt/schedule.ts:57 (addMonths)               |     4 |     1 | medium   |
| D50 | An oversized axis label can push the entire timeline beyond the chart                                                 | packages/plot/src/gantt/axis.ts:37 (fitGanttAxis)                |     4 |     1 | medium   |
| D51 | Resizing a date end can write a date earlier than the task's start.                                                   | packages/plot/src/gantt/edit.ts:36 (endDateAt)                   |     5 |     1 | low      |
