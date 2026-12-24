---
'@weasel-js/gestures': major
'@weasel-js/ui': patch
---

An overlay anchored inside an open shadow root moves to a portal host added inside that root after it mounts.

`subscribePortalHosts` takes the element the lookup starts from rather than a document, and watches every tree that element's `nearestPortalHost` walk passes through:

```ts
subscribePortalHosts(anchor.ownerDocument, onChange); // before
subscribePortalHosts(anchor, onChange); // now
```

<!-- entry: fix breaking -->
