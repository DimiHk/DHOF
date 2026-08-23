import { useSyncExternalStore } from "react"

const MOBILE_BREAKPOINT = 768
const MOBILE_MEDIA_QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`

/**
 * Read via `useSyncExternalStore` rather than `useState` + `useEffect`.
 *
 * The shadcn default set state synchronously inside an effect, which the React
 * Compiler lint rules reject: it forces a second render on every mount and
 * renders one frame with the wrong value. Subscribing to the media query
 * directly is both correct and the pattern the market-data store uses — see
 * `src/market-data/README.md`.
 *
 * `getSnapshot` returns a primitive, so reference stability is free here. That
 * is not true of object snapshots, which must be cached.
 */
function subscribe(onStoreChange: () => void) {
  const query = window.matchMedia(MOBILE_MEDIA_QUERY)
  query.addEventListener("change", onStoreChange)
  return () => query.removeEventListener("change", onStoreChange)
}

function getSnapshot() {
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches
}

/** There is no viewport on the server; assume desktop and correct on hydration. */
function getServerSnapshot() {
  return false
}

export function useIsMobile() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
