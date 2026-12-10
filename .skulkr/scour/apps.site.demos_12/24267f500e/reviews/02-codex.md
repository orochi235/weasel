# apps.site.demos.part5_1 review

- Main revision: `effc2d7db0de8bd74b3e54c13aa3274d998afb6f`
- Passes: 1
- Verification: source inspection
- Scope: scene scroller and grids, sound score, segment editing, and selection demos.

## Findings

1. **The Score demo gives no feedback when audio fails to start.** The Play handler starts the score only on successful engine unlock and supplies no rejection handler (`apps/site/demos/ScoreDemo.tsx:70`). The engine propagates a failed context resume while it is live (`packages/audio/src/createAudioEngine.ts:344`). On rejection, playback never begins, the UI still reads “stopped,” and no message tells the user why Play did nothing.
