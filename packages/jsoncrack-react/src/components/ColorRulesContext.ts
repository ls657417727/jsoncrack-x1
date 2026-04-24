import { createContext, useContext } from "react";
import type { NodeData, NodeRow } from "../types";

export interface ColorRule {
  id: string;
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  keyColor?: string;
}

export interface ResolvedNodeStyle {
  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
}

export interface ResolvedRowStyle {
  backgroundColor?: string;
  textColor?: string;
  keyColor?: string;
}

export interface ColorRulesContextValue {
  getNodeStyle: (node: NodeData) => ResolvedNodeStyle | null;
  getRowStyle: (row: NodeRow) => ResolvedRowStyle | null;
}

const EMPTY: ColorRulesContextValue = {
  getNodeStyle: () => null,
  getRowStyle: () => null,
};

export const ColorRulesContext = createContext<ColorRulesContextValue>(EMPTY);

export const useColorRulesContext = (): ColorRulesContextValue => useContext(ColorRulesContext);
