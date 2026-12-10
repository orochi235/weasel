# apps.site.demos.part5_5 single-pass review

Reviewed the ten files in the Skulkr area manifest at Weasel main commit `024e8ad90a8ccacac043993f5f762b56c97d94fd`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Demo controls, font loading, pane rendering, timeline playback, and frame export | 1 |

## DEMO55-01 · P3 · Frame export reports success when downloads are blocked

The frame demo says “saved” after issuing the download requests at `apps/site/demos/TimelineFramesDemo.tsx:77–79`. The helper at `packages/storage/src/fileIO.ts:8` clicks a download link and returns without confirmation. If browser settings block multiple automatic downloads or the user declines them, the demo can still say “saved” while some frames are missing.

Static review only. Stopped after the requested single pass.
