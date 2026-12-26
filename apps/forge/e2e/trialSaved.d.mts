export function readTrialSaved(want: { key: string; label: string; n: number }): Promise<boolean>;
export function pollUntil(probe: () => Promise<boolean>, options: { timeout: number; every: number }): Promise<boolean>;
