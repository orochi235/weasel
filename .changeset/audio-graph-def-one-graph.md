---
"@weasel-js/audio": patch
---

An `AudioGraph` refuses a def that another graph still holds, so two graphs can no longer share one source and stop each other's playback.

The def is free again once the graph holding it releases it: after its removal or replacement fades out, or when that graph is disposed. Code that added one def to two graphs at once now throws at the second `add` or `replace`, and `check` refuses the batch.

<!-- entry: fix breaking -->
