import { createServer, type AddressInfo } from 'node:net';

/**
 * The port a Playwright suite's dev server takes: `process.env[name]` when set, else a free one, written to
 * `process.env[name]` so the workers Playwright spawns, which load the config again, serve from the same port.
 * A fixed port let two runs on one machine collide, and let a local run attach to another checkout's server.
 */
export async function pickSuitePort(name: string): Promise<number> {
  const given = process.env[name];
  if (given) return Number(given);
  const port = await new Promise<number>((done, fail) => {
    const probe = createServer();
    probe.once('error', fail);
    probe.listen(0, () => {
      const { port: free } = probe.address() as AddressInfo;
      probe.close(() => done(free));
    });
  });
  process.env[name] = String(port);
  return port;
}
