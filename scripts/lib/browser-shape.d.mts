export function browserShape(
  cores: number,
  env?: Record<string, string | undefined>,
  options?: { beside?: boolean; gb?: number },
): { chromiums: number; tabs: number };
