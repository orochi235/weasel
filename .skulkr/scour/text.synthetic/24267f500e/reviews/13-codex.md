## Cluster extraction allocates a bucket for every paint at every cluster
- where: packages/text/src/textClusters.ts:197 (clustersOf)
- scenario: Lay out a long single-line rich-text label with per-letter colors through textClusters, as the text-on-path conversion in packages/text-tools/src/node/textItems.ts does. Even when every cluster contributes exactly one path, each cluster allocates and scans empty arrays for all the other paints. A line with 5,000 differently colored letters allocates 25 million buckets in a single conversion. Only paints represented in the current cluster need buckets.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: whole-text paint table expanded per cluster
- confidence: sure

## Outline preloading waits for unused faces in empty runs
- where: packages/text/src/textToPath.ts:75 (facesOf)
- scenario: Take the two-run input covered by textToPath.test.ts, a visible “H” followed by an empty run with its own family. Register the empty run's family with a slow outline URL. textToPath already succeeds with just the first face loaded, but awaiting loadTextOutlines starts and waits for the empty run's unrelated load. A face belonging only to an empty run supplies no outlines to the conversion and should be skipped.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: preload enumerates faces of empty runs
- confidence: sure

## Files read

packages/text/src/syntheticBold.ts
packages/text/src/syntheticItalic.ts
packages/text/src/test-seams.ts
packages/text/src/textClusters.ts
packages/text/src/textStyle.ts
packages/text/src/textToPath.ts
packages/text/src/visualGraphemes.ts

<!-- done: 2 findings, files read: 7 -->
