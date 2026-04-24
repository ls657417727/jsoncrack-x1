import { create } from "zustand";
import type { SourcePosition } from "../lib/utils/sourcePosition";

interface EditorPositionActions {
  setEditor: (editor: any | null) => void;
  setSourcePosition: (position: SourcePosition | null) => void;
  clearSourcePosition: () => void;
}

const initialStates = {
  editor: null as any | null,
  sourcePosition: null as SourcePosition | null,
};

export type EditorPositionStates = typeof initialStates;

const useEditorPosition = create<EditorPositionStates & EditorPositionActions>()((set, get) => ({
  ...initialStates,
  setEditor: editor => set({ editor }),
  setSourcePosition: position => set({ sourcePosition: position }),
  clearSourcePosition: () => set({ sourcePosition: null }),
}));

export default useEditorPosition;
