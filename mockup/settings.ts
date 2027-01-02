const SCENARIOS = ['normal', 'partial', 'empty', 'error', 'loading'] as const;
const VARIANTS = ['a', 'b'] as const;

function readSetting<T extends string>(name: string, allowed: readonly T[]): T {
  const storageKey = `mockup:${name}`;
  const requested = new URLSearchParams(window.location.search).get(name);
  const value = requested ?? sessionStorage.getItem(storageKey);
  const setting = allowed.find((option) => option === value) ?? allowed[0]!;
  sessionStorage.setItem(storageKey, setting);
  return setting;
}

export const scenario = readSetting('scenario', SCENARIOS);
export const variant = readSetting('variant', VARIANTS);
