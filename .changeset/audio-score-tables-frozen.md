---
'@weasel-js/audio': major
---

`SCORE_CUES` and `SCORE_MODES` are frozen, so editing one can no longer change which cue every score reads or the scales it plays.

`ScoreCue`'s fields, its `mood` included, are now `readonly`, and an assignment into either table throws in strict code. Copy an entry to edit it:

```ts
const draft = { ...SCORE_CUES[0], mood: { ...SCORE_CUES[0].mood, urgency: 0.4 } };
```

<!-- entry: breaking fix -->
