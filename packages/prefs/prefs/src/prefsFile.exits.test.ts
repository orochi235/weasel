/** Whether a process that opened a settings file, and never closed it, ends by itself. */
import { spawn } from 'node:child_process';
import { renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { pause, tempFile, type TempFile, until } from './prefsFile.fixture';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const ROOT = resolve(HERE, '../../../..');
let running: { kill(): void; file: TempFile }[] = [];
afterEach(() => {
  for (const { kill, file } of running) {
    kill();
    file.clean();
  }
  running = [];
});

/** Starts a process that does `does` over a file holding `text`. */
function started(text: string | undefined, does: string) {
  const file = tempFile(text);
  const child = spawn(process.execPath, ['--import', 'tsx', join(HERE, 'prefsFile.exits.fixture.ts'), file.path, does], {
    cwd: ROOT, env: { ...process.env, TSX_TSCONFIG_PATH: join(ROOT, 'tsconfig.json') }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const at = { said: '', ended: undefined as number | string | undefined };
  child.stdout.on('data', (data) => { at.said += String(data); });
  child.stderr.resume();
  child.on('close', (code, signal) => { at.ended = code ?? signal ?? 'unknown'; });
  running.push({ kill: () => child.kill('SIGKILL'), file });
  return { file, at };
}
/** Longer than the first wait before the file is read again, which held the process, and then than the second. */
const HELD_MS = 4000;

describe('a process that never closes its store', { timeout: 120_000 }, () => {
  it.each([['{ "$version": 2, "gates.max": 4 }', 4], ['{ "$version": 2, "gates.max": 4', 10], [undefined, 10]])('ends once it is done, over %j', async (text, max) => {
    for (const does of ['read', 'open']) {
      const { at } = started(text, does);
      await until(() => at.said !== '', 'the value');
      await until(() => at.ended !== undefined, `the process to end, having done "${does}"`, 20_000);
      expect([at.said, at.ended]).toEqual([`max ${max}\n`, 0]);
    }
  });

  it('lives until the file it waits to read is mended', async () => {
    const { file, at } = started('{ "$version": 2, "gates.max": 4', 'whenRead');
    await until(() => at.said !== '', 'the value');
    await pause(HELD_MS);
    expect([at.said, at.ended]).toEqual(['max 10\n', undefined]);
    file.write('{ "$version": 2, "gates.max": 4 }');
    await until(() => at.ended !== undefined, 'the process to end');
    expect([at.said, at.ended]).toEqual(['max 10\nread 4\n', 0]);
  });

  it('lives until what it wrote has landed', async () => {
    const { file, at } = started('{ "$version": 2, "gates.max": 4', 'set');
    await until(() => at.said !== '', 'the value');
    await pause(HELD_MS);
    expect(at.ended).toBeUndefined();
    file.write('{ "$version": 2, "gates.max": 4 }');
    await until(() => at.ended !== undefined, 'the process to end');
    expect([at.ended, file.json()]).toEqual([0, { $version: 2, 'gates.max': 4, 'gates.limit': 6 }]);
  });

  it('outlasts a path that nothing can be asked about, and hears of the file once it can be', async () => {
    const { file, at } = started('{ "$version": 2, "gates.max": 4 }', 'watch');
    await until(() => at.said !== '', 'the value');
    // Past the first look made unasked: those after it ask whether the file is the one last read.
    await pause(HELD_MS);
    const next = `${file.path}.next`;
    symlinkSync(file.path, next);
    renameSync(next, file.path);
    await pause(HELD_MS);
    expect([at.said, at.ended]).toEqual(['max 4\n', undefined]);
    writeFileSync(next, '{ "$version": 2, "gates.max": 5 }');
    renameSync(next, file.path);
    await until(() => at.said === 'max 4\nmax 5\n', 'the file to be heard of');
    expect(at.ended).toBeUndefined();
  });

  it('ends after a flush with nothing to send', async () => {
    const { at } = started('{ "$version": 2, "gates.max": 4', 'flush');
    await until(() => at.ended !== undefined, 'the process to end');
    expect([at.said, at.ended]).toEqual(['max 10\nflushed true\n', 0]);
  });
});
