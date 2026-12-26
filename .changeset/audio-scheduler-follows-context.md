---
'@weasel-js/audio': major
---

An engine's scheduled callbacks wait while its context is suspended or not yet unlocked and fire on resume with their own `when`, and a closed context drops every queued callback and voice.

A pattern or score player started before unlock now holds its first step until the context runs. Each voice waiting when the context closes gets one `onDrop('stopped')`.

<!-- entry: breaking fix -->
