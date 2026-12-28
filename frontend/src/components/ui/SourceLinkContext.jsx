"use client";

import { createContext, useContext } from "react";

const SourceLinkContext = createContext(null);

/**
 * Optional resolver supplied by the workspace layer:
 *   resolve(id) -> { href } | { onClick } | null
 * Keeping it in context means CitedText, AiBlock and SourceChip do
 * not need a resolver prop drilled through every component.
 */
export function SourceLinkProvider({ resolve, children }) {
  return (
    <SourceLinkContext.Provider value={resolve ?? null}>
      {children}
    </SourceLinkContext.Provider>
  );
}

export function useSourceLink() {
  return useContext(SourceLinkContext);
}
