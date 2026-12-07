# animator_2 review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed skeleton axes and editing, skinning, IK and weight editing, slew, stagger scheduling and supervision, and row movement. One finding from static inspection.

### Medium — A throwing child cancellation can leave the rest of a stagger running

`packages/animator/src/stagger.ts` clears the composite's child list before calling each child's `cancel()`. A child cancellation can throw, for example from an `onCancel` callback or from committing a target value. The loop then skips later children. The animator retires the composite even when its cleanup throws, so those children can continue updating their targets after the caller cancels the stagger.
