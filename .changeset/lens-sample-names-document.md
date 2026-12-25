---
'@weasel-js/labkit': major
---

A routed lens source samples the window a point is in when a lab's trials span an opener and a popout.

`LensSource.sample(client, through?, doc?)` takes the point's document, `LensSampler` and `LensSourceRequest` carry an optional `doc`, and `LoupeSampler` is `(client, doc?) => string | null`. A slotless sample with no `doc` reads the page's own document, where it used to read whichever document held the first registered region; a lab wholly inside a popout passes that popout's document:

```ts
source.sample?.(client, undefined, popout.document);
```

<!-- entry: breaking api fix -->
