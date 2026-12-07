# routing.interactions.dispatcher_2 single-pass review

Reviewed Weasel main at `5b3525567b6e4139329653e2fd28697547e90a88`. The static pass focused on dispatcher ownership and tracing, gesture activation and teardown, and handoff between ranked actions.

## Findings

- **A listener can be retained after unsubscribing during deferred activation** (low). `packages/routing/src/interactions/dispatcher/deferredStart.ts:20` records the underlying unsubscribe handle only after calling the inner handle's subscription function. If subscribing synchronously notifies a listener and that listener unsubscribes, the outer removal runs before the new cleanup exists. The activation loop can then put the removed listener back in the map, leaving the underlying subscription active beyond its intended lifetime.
