## Whole-second drag snapping overrides millisecond ticks for fractional epoch seconds
- where: packages/plot/src/gantt/dates.ts:64 (STEPS)
- scenario: Use dateFormat X and a task starting at 1767225600.1 seconds and ending at 1767225600.4. The axis shows subsecond ticks and the date parser and formatter preserve fractional seconds. A move between those ticks leaves the start unchanged because both instants snap to the same whole second. Moving on the subsecond axis should preserve the precision that X already reads and writes.
- evidence: read
- severity: medium
- size: line
- cause: X classified as whole-second precision
- confidence: sure

## Date-format changes can silently reschedule tasks
- where: packages/plot/src/gantt/structure.ts:164 (setGanttDateFormat)
- scenario: With tasks starting on 2024-01-01 and 2024-01-13, set the Date format field to YYYYMD. January 13 becomes 2024113, which parses as November 3. Changing to MM-DD likewise clamps both dates to 1970-12-31 and writes 12-31 for both. The conversion should preserve the original instants or decline the change when the new format cannot represent them.
- evidence: read
- severity: medium
- size: function
- cause: unverified date rewrite
- confidence: sure

## Twelve-hour task dates fail to parse
- where: packages/plot/src/gantt/dates.ts:4 (TOKENS)
- scenario: Import a Gantt with dateFormat YYYY-MM-DD hh:mm A and tasks with explicit starts at 2026-01-05 01:30 PM and 2026-01-05 02:00 PM. The token scanner treats hh and A as literals, so scheduleGantt puts both tasks at its fallback date instead of the two afternoon times. The Date format field also rejects those dates on edit.
- evidence: read
- severity: medium
- size: design
- cause: missing twelve-hour and meridiem tokens
- confidence: sure

## Comma-separated today-marker dash lengths are lost
- where: packages/plot/src/gantt/todayMarker.ts:10 (todayStroke)
- scenario: Set the today marker style to stroke: red; stroke-dasharray: 4, 2. On a chart that spans today, the line uses [4, 4] because the declaration tokenizer drops the 2 and duplicates the remaining odd-length pattern. CSS dash arrays accept commas and the line should use [4, 2].
- evidence: read
- severity: low
- size: function
- cause: declaration splitting consumes dash separators
- confidence: sure

## Empty sections reserve space for headings the chart never draws
- where: packages/plot/src/gantt/compile.ts:54 (compileGantt)
- scenario: Move the last task out of a section with a long name using the task's Section field. The empty section draws neither its row band nor its label, but its name still sets sectionWidth. If the remaining sections have short names, up to half of the chart can stay blank to the left of the timeline. The heading measurement should use the sections that still draw headings.
- evidence: read
- severity: low
- size: line
- cause: heading measurement includes empty sections
- confidence: sure

## Exported duration ends can come back as date ends
- where: packages/plot/src/gantt/text.ts:35 (parseGanttEnd)
- scenario: In a Gantt using dateFormat D[d], insert a task and set its Start field to 10d. Mermaid export writes the inserted task's default one-day duration as 1d. Reimport interprets that string as January 1, 1970, then clamps the end to the January 10 start, collapsing the bar. The format needs a way to preserve the distinction or the export needs to flag the collision.
- evidence: read
- severity: low
- fix: packages/diagram-formats/src/mermaid/gantt/write.ts
- size: design
- cause: date and duration spellings overlap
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
