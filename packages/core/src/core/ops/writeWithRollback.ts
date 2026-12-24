export function writeWithRollback<T>(run: (onRollback: (undo: () => void) => void) => T): T {
  const undos: (() => void)[] = [];
  try {
    return run((undo) => { undos.push(undo); });
  } catch (error) {
    const errors: unknown[] = [error];
    for (const undo of undos.reverse()) {
      try {
        undo();
      } catch (rollbackError) {
        errors.push(rollbackError);
      }
    }
    if (errors.length > 1) throw new AggregateError(errors, 'Operation rollback failed');
    throw error;
  }
}
