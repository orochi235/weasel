import { describe, it, expect } from 'vitest';
import { portPair } from './fakePorts';

describe('the fake port', () => {
  it('throws on a post to a port either end disconnected, as Chromium does', () => {
    const [local, remote] = portPair('p');
    remote.disconnect();
    expect(() => local.postMessage(1)).toThrow(/disconnected port/);
    expect(() => remote.postMessage(1)).toThrow(/disconnected port/);
    expect(local.received).toEqual([]);
  });

  it('fires onDisconnect on the other end only', () => {
    const [local, remote] = portPair('p');
    const heard: string[] = [];
    local.onDisconnect.addListener(() => heard.push('local'));
    remote.onDisconnect.addListener(() => heard.push('remote'));
    local.disconnect();
    expect(heard).toEqual(['remote']);
  });
});
