# plot.part1_2: saturation

Repeated blind reviews of the area `plot.part1_2` (9 files, 965 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $1.09, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.07. `skulkr scour report plot.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       13 |  12 |       13 |  12 |   1 |       29.5 |   16.5 |    73.5% | $0.24 |    $0.02 |     2.4 |
|   3 | codex  |       13 |   5 |       18 |  10 |   7 |       22.8 |    4.8 |    21.8% | $0.26 |    $0.03 |     1.8 |
|   4 | codex  |       19 |   8 |       26 |  14 |   4 |       44.4 |   18.4 |    25.6% | $0.27 |    $0.03 |     2.5 |
|   5 | codex  |       23 |   8 |       34 |  17 |   5 |       57.1 |   23.1 |    21.2% | $0.31 |    $0.03 |     2.9 |
|   6 | codex  |       14 |   2 |       36 |  18 |   3 |       81.0 |   45.0 |    19.9% | $0.21 |    $0.04 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       36 |       82.3 |   46.3 |    20.1% |       – |
| all sources | Chao2     |         7 |       36 |        6.0 |   46.3 |    20.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                | where                                                            | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | Changing a Gantt chart's date format can move existing tasks and drop date exclusions.                                | packages/plot/src/gantt/structure.ts:144                         |     1 |     5 | medium   |
| D2  | A task label can disappear off the left edge of the chart.                                                            | packages/plot/src/gantt/compile.ts:131 (taskMarks)               |     2 |     4 | medium   |
| D3  | Editing a large supported epoch timestamp writes a date that cannot be parsed.                                        | packages/plot/src/gantt/dates.ts:105 (formatGanttDate)           |     2 |     5 | low      |
| D4  | Resizing onto an excluded-day gap can pick the farther endpoint.                                                      | packages/plot/src/gantt/schedule.ts:92 (ganttDurationBetween)    |     2 |     3 | medium   |
| D5  | A circular dependency can turn a positive duration into a zero-width bar.                                             | packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)          |     2 |     1 | medium   |
| D6  | Named-month Day.js dates are rejected and tasks fall back to the first date.                                          | packages/plot/src/gantt/dates.ts:3 (partsOf)                     |     2 |     5 | medium   |
| D7  | A valid date-shaped task end is silently changed to a duration by the schema.                                         | packages/plot/src/gantt/schema.ts:78 (ganttSchema)               |     2 |     3 | low      |
| D8  | A duration that overflows to Infinity is accepted and draws a zero-length task.                                       | packages/plot/src/gantt/text.ts:41 (parseGanttEnd)               |     2 |     5 | low      |
| D9  | A whole-month resize can miss its exact target on long calendar spans.                                                | packages/plot/src/gantt/schedule.ts:105 (monthsBetween)          |     2 |     1 | low      |
| D10 | An exclusion-list edit can be mistaken for a no-op when a date contains a comma.                                      | packages/plot/src/gantt/structure.ts:152 (setGanttExcludes)      |     2 |     5 | low      |
| D11 | The exclusions field splits a single valid date containing a comma.                                                   | packages/plot/src/gantt/schema.ts:96 (ganttSchema)               |     2 |     5 | low      |
| D12 | A timed day-duration task can consume excluded weekend hours.                                                         | packages/plot/src/gantt/schedule.ts:83 (endAfter)                |     2 |     4 | medium   |
| D13 | A zero-width today marker becomes a visible two-pixel line.                                                           | packages/plot/src/gantt/compile.ts:56 (todayStroke)              |     2 |     2 | low      |
| D14 | Short task labels can overwrite the section heading.                                                                  | packages/plot/src/gantt/compile.ts:130 (taskMarks)               |     3 |     1 | medium   |
| D15 | A task outside a dependency cycle can start before its predecessor's displayed end.                                   | packages/plot/src/gantt/schedule.ts:206 (scheduleGantt)          |     3 |     4 | medium   |
| D16 | Long-duration inversion counts exclusions that the forward calculation skipped.                                       | packages/plot/src/gantt/schedule.ts:98 (ganttDurationBetween)    |     3 |     1 | low      |
| D17 | Setting matching task tags leaves duplicates and noncanonical ordering in place.                                      | packages/plot/src/gantt/structure.ts:132 (setGanttTaskTags)      |     3 |     4 | low      |
| D18 | Clamping an edited task end can still store a date before the task starts.                                            | packages/plot/src/gantt/edit.ts:45 (setGanttEndDay)              |     3 |     3 | medium   |
| D19 | Snapping to an hour can move a sub-hour task outside its entire timeline.                                             | packages/plot/src/gantt/editor.ts:43 (ganttEditor.drag)          |     4 |     1 | medium   |
| D20 | Section headings can consume all available timeline width in a narrow plot.                                           | packages/plot/src/gantt/compile.ts:66 (compileGantt)             |     4 |     3 | medium   |
| D21 | Compiling a large schedule can exceed the JavaScript engine's argument limit.                                         | packages/plot/src/gantt/compile.ts:101 (compileGantt)            |     4 |     1 | low      |
| D22 | Setting Start to a non-text value erases the task's start date or dependency.                                         | packages/plot/src/gantt/schema.ts:68 (TASK_COLUMNS Start setter) |     4 |     3 | medium   |
| D23 | The today marker ignores its configured opacity.                                                                      | packages/plot/src/gantt/compile.ts:55 (todayStroke)              |     4 |     2 | low      |
| D24 | Dragging can change the task date while the preview stays at the same horizontal position.                            | packages/plot/src/gantt/editor.ts:42 (ganttEditor.drag)          |     4 |     1 | medium   |
| D25 | Parsing fractional Unix seconds can lose one millisecond.                                                             | packages/plot/src/gantt/dates.ts:66 (parseGanttDate)             |     4 |     1 | low      |
| D26 | The compiler measures bold section headings using the regular font face.                                              | packages/plot/src/gantt/compile.ts:66 (compileGantt)             |     4 |     1 | low      |
| D27 | Adjacent unpadded date fields can produce dates that read back differently.                                           | packages/plot/src/gantt/dates.ts:58 (parseGanttDate)             |     5 |     2 | low      |
| D28 | Hour snapping changes a task's minute component during a move.                                                        | packages/plot/src/gantt/editor.ts:43 (ganttEditor.drag)          |     5 |     1 | medium   |
| D29 | Long durations stop skipping excluded days once the forward walk reaches its cutoff.                                  | packages/plot/src/gantt/schedule.ts:82 (endAfter)                |     5 |     1 | low      |
| D30 | Rounding a resized weekly duration can push it across the walk cutoff.                                                | packages/plot/src/gantt/schedule.ts:100 (ganttDurationBetween)   |     5 |     1 | low      |
| D31 | Resizing a task without horizontal movement can change its fractional duration.                                       | packages/plot/src/gantt/editor.ts:47 (ganttEditor.drag)          |     5 |     1 | medium   |
| D32 | Moving an undated task in a time-only chart sends it to 1970.                                                         | packages/plot/src/gantt/edit.ts:29 (setGanttStartDay)            |     5 |     1 | medium   |
| D33 | Long axis date formats cause tick labels to overlap and extend outside the chart.                                     | packages/plot/src/gantt/compile.ts:94 (compileGantt)             |     5 |     1 | medium   |
| D34 | The today marker ignores its configured dash style.                                                                   | packages/plot/src/gantt/compile.ts:48 (todayStroke)              |     5 |     1 | low      |
| D35 | Formatting a negative fractional epoch timestamp can produce text that cannot be parsed.                              | packages/plot/src/gantt/dates.ts:105 (formatGanttDate)           |     6 |     1 | low      |
| D36 | Dragging a dependent task back to its original position removes its dependency even though its position is unchanged. | packages/plot/src/gantt/editor.ts:44 (ganttEditor.drag)          |     6 |     1 | medium   |
