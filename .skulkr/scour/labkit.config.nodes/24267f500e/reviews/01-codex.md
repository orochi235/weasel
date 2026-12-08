# labkit.config_2 — Codex single pass

Reviewed Weasel main at c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3. Static review covered preference conversion, compound and numeric fields, config sweeps, heading controls, and overlaid schema access.

## A union variant can declare an ordinary field at its own discriminator

Low severity. Confirmed by source inspection in `packages/labkit/src/config/compound.ts` at `compound.union`. The builder accepts a variant with a field named after the union tag. It overwrites the default for that field with the variant name but still includes the original field schema in the variant. The resulting record and editor schema disagree on what can be stored there, and the inferred value type can be impossible when the two field types conflict. Reject variants that redeclare their discriminator.
