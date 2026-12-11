import { createContext, useContext } from "react";
import type { Schema } from "../api/client";
export const Workspace = createContext<{
  boot: Schema["Bootstrap"];
  reload: () => void;
} | null>(null);
export function useWorkspace() {
  const value = useContext(Workspace);
  if (!value) throw new Error("Workspace not loaded");
  return value;
}
