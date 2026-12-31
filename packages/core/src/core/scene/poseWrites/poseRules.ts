import { sameValue } from '../posing/sameValue';
import { refuseTiltedPage } from '../layers/uprightPages';

export function changesPose(
  node: { id: string; pose: unknown; page?: unknown; pageRun?: unknown },
  pose: unknown,
): boolean {
  if (sameValue(node.pose, pose)) return false;
  refuseTiltedPage('setPose', node.id, pose, node);
  return true;
}
