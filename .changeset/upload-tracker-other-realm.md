---
"@weasel-js/renderer": patch
---

The vertex upload tracker lists an upload whose `Float32Array` came from another realm, such as a `structuredClone` under jsdom.

<!-- entry: rank=-5 fix -->
