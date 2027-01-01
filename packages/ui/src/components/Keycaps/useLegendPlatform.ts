import { useSyncExternalStore } from 'react';
import { detectPlatform, type Platform } from '@weasel-js/gestures';

const subscribe = () => () => {};
const serverPlatform = (): Platform => 'macos';

export function useLegendPlatform(platform?: Platform): Platform {
  const detected = useSyncExternalStore(subscribe, platform === undefined ? detectPlatform : serverPlatform, serverPlatform);
  return platform ?? detected;
}
