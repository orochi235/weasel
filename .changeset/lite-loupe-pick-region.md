---
'@weasel-js/labkit': minor
---

A pick inside a lite loupe takes the color of the region the lens shows, even where the point lies over a neighboring one.

`LensSource.sample` takes the lens it is read through as an optional second argument, and `createRoutedSource` answers from the region that lens shows. `useLoupe`'s `sample` is likewise handed the lens for a pick inside it.

<!-- entry: fix api -->
