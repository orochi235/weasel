---
'@weasel-js/loupe': patch
---

A pin put back with `holdPin` out of the lens' sight takes its color once the lens can see it, on a surface without `subscribeFrame`.

It is sampled on the next call into the model that finds the pin in sight.

<!-- entry: fix -->
