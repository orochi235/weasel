weasel is an engine: a value its declared types accept is valid input, and a wrong result for one is a defect, however
unusual the value (a zero-length segment, coincident points, an empty list, an infinite duration, a degenerate
transform), with no caller in the repository needed. The fix for a value weasel should not accept is a narrower type,
not a runtime check, so where the honest fix is a type that refuses the bad input (two fields that should be two
variants, a field one variant accepts and ignores, a `number` that is really one of a few kinds), report that, with
`size: design` if you give one: it costs nothing at runtime. A value no type can refuse (NaN, a
non-integer where a count goes) is a defect only where it corrupts state or output rather than throwing or being
ignored; floating-point precision or overflow at magnitudes no real use reaches is not one. Spend your reading on
wrong results for ordinary and unusual valid input, call orders that break state, and two paths answering one question differently.
