import { describe, expect, it } from 'vitest';
import { stepUnder } from './playSteps';

const fails = (error: unknown) => () => {
  throw error;
};

describe('a play step that fails', () => {
  const step = stepUnder(new AbortController().signal);

  it('names itself over the error it caught, thrown or rejected, keeping its stack', async () => {
    const error = new Error('no row');
    for (const fn of [fails(error), async () => fails(error)()]) {
      await step('Open menu', () => {});
      const caught = (await step('Choose a row', fn).catch((e: unknown) => e)) as Error;
      expect(caught.message).toBe('Choose a row: no row');
      expect(caught.cause).toBe(error);
      expect(caught.stack).toBe(`Choose a row: ${error.stack}`);
    }
  });

  it('reads as a path of labels where steps nest', async () => {
    const caught = (await step('Fill in', () => step('Name', fails('blank'))).catch((e: unknown) => e)) as Error;
    expect(caught.message).toBe('Fill in > Name: blank');
    expect(caught.cause).toBe('blank');
  });

  it('keeps the cause when a rejection cannot be converted to text', async () => {
    const errors: Record<string, string> = Object.create(null);
    errors.name = 'Required';
    const caught = await step('Validate', () => Promise.reject(errors)).catch((e: unknown) => e) as Error;
    expect(caught.message).toContain('Validate');
    expect(caught.cause).toBe(errors);
  });

  it('passes on the reason its play was aborted for', async () => {
    const run = new AbortController();
    const reason = new Error('another story run started');
    const under = stepUnder(run.signal);
    const caught = await under('Outer', () => {
      run.abort(reason);
      return under('Inner', () => {});
    }).catch((e: unknown) => e);
    expect(caught).toBe(reason);
  });
});
