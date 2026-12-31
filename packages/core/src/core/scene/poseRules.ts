import { sameValue } from './sameValue';
import { refuseTiltedPage } from './uprightPages';

export function changesPose(
  node: { id: string; pose: unknown; page?: unknown; pageRun?: unknown },
  pose: unknown,
): boolean {
  if (sameValue(node.pose, pose)) return false;
  refuseTiltedPage('setPose', node.id, pose, node);
  return true;
}
