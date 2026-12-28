---
'@weasel-js/diagram': patch
---

`checkPipeline` reports `reserved-id` for a stage, cluster, or wire id that is another's followed by `/`, such as `blur/label` beside `blur`.

Those ids are kept for the parts a look draws, and one that matches a part makes the chart throw. A wire with such an id is drawn without it.

<!-- entry: fix -->
