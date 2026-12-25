---
"@weasel-js/diagram": patch
---

A bypassed live audio stage passes each output the first input of that output's type that actually sounds, so a bypassed source no longer silences a Mix or crowds a single-wire input, and a bypassed Mix carrying two sources into a single-wire input fails that input.

<!-- entry: fix behavior -->
