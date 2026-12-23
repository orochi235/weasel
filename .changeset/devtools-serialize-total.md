---
'@weasel-js/devtools': minor
---

`serialize` writes at most 10,000 values in one call, or as many as its new `values` limit says, so inspecting data that repeats a shared object many times no longer stalls the page. Each array, map, set, or object past that is a `cut` tag, which the panel shows as `[cut for size]`.

<!-- entry: fix api -->
