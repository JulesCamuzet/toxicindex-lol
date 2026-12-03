/** Tiny signal: "stored data changed", so connected pages get fresh numbers without asking. */
const listeners = new Set<() => void>();

export const onDataChanged = (fn: () => void) => listeners.add(fn);
export const notifyDataChanged = () => listeners.forEach((fn) => fn());
