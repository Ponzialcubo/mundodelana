import { useSyncExternalStore } from "react";

/** The yarn picked in the home banner: the other pieces of the page are worked in it too. */
let yarn = "rosa";
const listeners = new Set<() => void>();
export function setHomeYarn(key: string) {
  yarn = key;
  listeners.forEach((f) => f());
}
export const useHomeYarn = () => useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => yarn, () => "rosa");
