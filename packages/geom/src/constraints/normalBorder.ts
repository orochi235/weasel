/** Solve `(I + W Wᵀ) z = b` after whitening the sparse factor. QR keeps the small eigenvalues
 *  separate from the large hub directions even when damping is the only diagonal in some rows. */
export function solveBorder(columns: Float64Array[], z: Float64Array): Float64Array | null {
  const n = Math.min(columns.length, z.length);
  const diag = new Float64Array(n);
  for (let k = 0; k < n; k++) {
    const c = columns[k];
    let sum = 0;
    for (let i = k; i < c.length; i++) sum += c[i] * c[i];
    const norm = Math.sqrt(sum);
    if (!Number.isFinite(norm)) return null;
    if (norm === 0) continue;
    const d = c[k] < 0 ? norm : -norm;
    const scale = Math.sqrt(2 * (1 - c[k] / d));
    c[k] = (c[k] / d - 1) / scale;
    for (let i = k + 1; i < c.length; i++) c[i] = c[i] / d / scale;
    diag[k] = d;
    for (let j = k + 1; j < columns.length; j++) reflect(c, columns[j], k);
    reflect(c, z, k);
  }

  // The first n rows are the only ones changed by R Rᵀ.
  const triangular = (row: number, column: number) => row === column ? diag[row] : columns[column][row];
  const lower = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let value = i === j ? 1 : 0;
      for (let k = i; k < n; k++) value += triangular(i, k) * triangular(j, k);
      for (let k = 0; k < j; k++) value -= lower[i * n + k] * lower[j * n + k];
      if (i === j && !(value > 0)) return null;
      lower[i * n + j] = i === j ? Math.sqrt(value) : value / lower[j * n + j];
    }
  }
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < i; k++) z[i] -= lower[i * n + k] * z[k];
    z[i] /= lower[i * n + i];
  }
  for (let i = n - 1; i >= 0; i--) {
    z[i] /= lower[i * n + i];
    for (let k = 0; k < i; k++) z[k] -= lower[i * n + k] * z[i];
  }
  // Compute Wᵀ z in the rotated frame, before a small hub projection can be lost in the unrotated rows.
  const hubStep = new Float64Array(columns.length);
  for (let j = 0; j < columns.length; j++) {
    for (let i = 0; i <= j && i < n; i++) hubStep[j] += triangular(i, j) * z[i];
  }
  for (let k = n - 1; k >= 0; k--) if (diag[k] !== 0) reflect(columns[k], z, k);
  return hubStep;
}

function reflect(unit: Float64Array, column: Float64Array, start: number): void {
  let twice = 0;
  for (let i = start; i < unit.length; i++) twice += unit[i] * column[i];
  twice *= 2;
  for (let i = start; i < unit.length; i++) column[i] -= twice * unit[i];
}
