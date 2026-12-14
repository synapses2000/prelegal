import { useSyncExternalStore } from "react";

/** For values that never change after hydration, so nothing needs to be watched. */
export const subscribeToNothing = () => () => {};

/** False while prerendering and hydrating, then true in the browser. */
export const useHydrated = () => useSyncExternalStore(subscribeToNothing, () => true, () => false);
