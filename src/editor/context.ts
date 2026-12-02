import { createContext, useContext, type Accessor } from "solid-js";
import type { InputEngine } from "../lib/input";
import type { AppStore } from "../lib/store";
import type { KeyDef, KeyStyle } from "../lib/schema";

export type Capture = null | { mode: "add" } | { mode: "rebind"; uid: string };

export interface EditorCtx {
  store: AppStore;
  engine: InputEngine;
  selected: Accessor<ReadonlySet<string>>;
  setSelected: (s: ReadonlySet<string>) => void;
  /** Keys that inspector edits apply to: the selection, or every key when nothing is selected. */
  targets: () => KeyDef[];
  editStyle: (patch: Partial<KeyStyle>, tag?: string) => void;
  editTargets: (fn: (k: KeyDef) => void, tag?: string) => void;
  capture: Accessor<Capture>;
  setCapture: (c: Capture) => void;
  overlayOn: Accessor<boolean>;
  toggleOverlay: () => Promise<void>;
  toast: (msg: string, opts?: { undo?: boolean }) => void;
  requestFit: () => void;
  fitSignal: Accessor<number>;
  removeSelected: () => void;
  duplicateSelected: () => void;
  /** group whose members can be clicked individually (entered by double-click) */
  enteredGroup: Accessor<string | null>;
  setEnteredGroup: (g: string | null) => void;
  groupSelected: () => void;
  ungroupSelected: () => void;
  autoLayoutSelected: () => void;
  copySelected: () => void;
  cutSelected: () => void;
  paste: () => void;
  /** app version, "dev" in the browser preview */
  version: Accessor<string>;
  checkUpdates: () => Promise<void>;
}

export const EditorContext = createContext<EditorCtx>();

export function useEditor(): EditorCtx {
  const ctx = useContext(EditorContext);
  if (!ctx) throw new Error("EditorContext missing");
  return ctx;
}
