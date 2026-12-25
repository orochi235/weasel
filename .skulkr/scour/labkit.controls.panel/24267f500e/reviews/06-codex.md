# labkit.controls_2 review

Reviewed Weasel main at `c1cbb7b3ca6e50574bff36ac5dd65e36e4f22ce3` in one static pass.

Scope included ControlMatrix, ControlPanel, its stylesheet, and its Storybook coverage. Checked editor lifetime, schema and field-choice wiring, and root and section collapse state against the existing ledger. The matrix still resolves an open editor against schema visibility without checking whether its row and column remain rendered. The ledger already records this as D1. No distinct defect confirmed.
