# apps.site.demos.part5_5 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: text and theme demos, shared tiled rendering, timeline playback, and frame export.

## Findings

1. **Frame export can report “saved” when the browser blocked some downloads.** The demo requests a separate download for every PNG and reports “saved” after the last request (`apps/site/demos/TimelineFramesDemo.tsx:72`). The download helper returns no completion result (`packages/storage/src/fileIO.ts:8`). If the browser blocks part of the sequence, the demo can still show success even though only some frames reached the user.
