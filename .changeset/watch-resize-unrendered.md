---
'@weasel-js/react': minor
---

`watchResize` leaves alone an element in a document that lays nothing out, such as a `<template>`'s content, so a hidden copy mounted there no longer raises a ResizeObserver loop.

`observeLaidOut(observer, el, options?)` applies the same rule to a `ResizeObserver` of your own: it observes `el` only where it can be laid out.

<!-- entry: fix api -->
