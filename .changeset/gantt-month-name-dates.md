---
"@weasel-js/plot": patch
---

A gantt `dateFormat` reads and writes English month names: `MMM` as `Jan` and `MMMM` as `January`, in any case, so `DD MMM YYYY` dates no longer fall back to the chart's first date.

<!-- entry: fix -->
