const SEED_REF = /^\{seeds\.([\w-]+)\}$/;

/** The seed named by an authored reference, if the value is a seed reference. */
export function seedReference(value: unknown): string | undefined {
  return typeof value === 'string' ? SEED_REF.exec(value.trim())?.[1] : undefined;
}
