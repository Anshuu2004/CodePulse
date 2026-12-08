import * as React from "react"

const MOBILE_BREAKPOINT = 768

const subscribeMobileBreakpoint = (onStoreChange: () => void) => {
  if (typeof window === "undefined") {
    return () => {}
  }
  const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
  mql.addEventListener("change", onStoreChange)
  return () => mql.removeEventListener("change", onStoreChange)
}

const getIsMobileSnapshot = () =>
  typeof window !== "undefined" && window.innerWidth < MOBILE_BREAKPOINT

export function useIsMobile() {
  return React.useSyncExternalStore(
    subscribeMobileBreakpoint,
    getIsMobileSnapshot,
    () => false
  )
}
