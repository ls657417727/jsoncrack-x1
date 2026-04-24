import { create } from "zustand";
import { persist } from "zustand/middleware";

export type MatchType = "key" | "value" | "path" | "type" | "parentKey" | "parentType";

export type MatchOperator =
  | "equals"
  | "contains"
  | "startsWith"
  | "endsWith"
  | "regex"
  | "notEquals"
  | "notContains";

type NodeType = "object" | "array" | "string" | "number" | "boolean" | "null";

interface LocalNodeRow {
  key: string | null;
  value: string | number | null | boolean;
  type: NodeType;
  childrenCount?: number;
}

interface LocalNodeData {
  id: string;
  text: LocalNodeRow[];
  path?: (string | number)[];
  parentKey?: string;
  parentType?: string;
}

export interface ColorRule {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;

  matchType: MatchType;
  matchValue: string;
  matchOperator: MatchOperator;
  caseSensitive: boolean;

  backgroundColor?: string;
  textColor?: string;
  borderColor?: string;
  keyColor?: string;
}

interface ColorRulesState {
  rules: ColorRule[];
}

interface ColorRulesActions {
  addRule: (rule: Omit<ColorRule, "id" | "priority">) => void;
  updateRule: (id: string, rule: Partial<ColorRule>) => void;
  deleteRule: (id: string) => void;
  toggleRule: (id: string) => void;
  moveRule: (id: string, direction: "up" | "down") => void;
  clearRules: () => void;
}

const generateId = () => `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

export const matchValue = (
  targetValue: string | number | null | boolean | undefined,
  ruleValue: string,
  operator: MatchOperator,
  caseSensitive: boolean
): boolean => {
  if (targetValue === null || targetValue === undefined) {
    return operator === "equals" && ruleValue === "null";
  }

  const targetStr = String(targetValue);
  const ruleStr = caseSensitive ? ruleValue : ruleValue.toLowerCase();
  const target = caseSensitive ? targetStr : targetStr.toLowerCase();

  switch (operator) {
    case "equals":
      return target === ruleStr;
    case "notEquals":
      return target !== ruleStr;
    case "contains":
      return target.includes(ruleStr);
    case "notContains":
      return !target.includes(ruleStr);
    case "startsWith":
      return target.startsWith(ruleStr);
    case "endsWith":
      return target.endsWith(ruleStr);
    case "regex":
      try {
        const regex = new RegExp(ruleValue, caseSensitive ? "" : "i");
        return regex.test(targetStr);
      } catch {
        return false;
      }
    default:
      return false;
  }
};

export const getNodeMatchValue = (
  node: LocalNodeData,
  matchType: MatchType
): string | number | null | boolean | undefined => {
  switch (matchType) {
    case "key":
      return node.text[0]?.key;
    case "value":
      return node.text[0]?.value;
    case "type":
      return node.text[0]?.type;
    case "parentKey":
      return node.parentKey;
    case "parentType":
      return node.parentType;
    case "path":
      return node.path ? JSON.stringify(node.path) : undefined;
    default:
      return undefined;
  }
};

export const getRowMatchValue = (
  row: LocalNodeRow,
  matchType: MatchType
): string | number | null | boolean | undefined => {
  switch (matchType) {
    case "key":
      return row.key;
    case "value":
      return row.value;
    case "type":
      return row.type;
    default:
      return undefined;
  }
};

export const matchNode = (node: LocalNodeData, rule: ColorRule): boolean => {
  if (!rule.enabled) return false;

  const targetValue = getNodeMatchValue(node, rule.matchType);
  return matchValue(targetValue, rule.matchValue, rule.matchOperator, rule.caseSensitive);
};

export const matchRow = (row: LocalNodeRow, rule: ColorRule): boolean => {
  if (!rule.enabled) return false;

  if (
    rule.matchType === "path" ||
    rule.matchType === "parentKey" ||
    rule.matchType === "parentType"
  ) {
    return false;
  }

  const targetValue = getRowMatchValue(row, rule.matchType);
  return matchValue(targetValue, rule.matchValue, rule.matchOperator, rule.caseSensitive);
};

export const getMatchingRule = (node: LocalNodeData, rules: ColorRule[]): ColorRule | null => {
  const enabledRules = rules.filter(r => r.enabled).sort((a, b) => b.priority - a.priority);

  for (const rule of enabledRules) {
    if (matchNode(node, rule)) {
      return rule;
    }
  }

  return null;
};

export const getRowMatchingRule = (row: LocalNodeRow, rules: ColorRule[]): ColorRule | null => {
  const enabledRules = rules.filter(r => r.enabled).sort((a, b) => b.priority - a.priority);

  for (const rule of enabledRules) {
    if (matchRow(row, rule)) {
      return rule;
    }
  }

  return null;
};

const initialStates: ColorRulesState = {
  rules: [],
};

const useColorRules = create(
  persist<ColorRulesState & ColorRulesActions>(
    (set, get) => ({
      ...initialStates,

      addRule: rule => {
        const newRule: ColorRule = {
          ...rule,
          id: generateId(),
          priority: get().rules.length,
        };
        set(state => ({ rules: [...state.rules, newRule] }));
      },

      updateRule: (id, updates) => {
        set(state => ({
          rules: state.rules.map(rule => (rule.id === id ? { ...rule, ...updates } : rule)),
        }));
      },

      deleteRule: id => {
        set(state => {
          const rules = state.rules.filter(rule => rule.id !== id);
          return {
            rules: rules.map((rule, index) => ({ ...rule, priority: index })),
          };
        });
      },

      toggleRule: id => {
        set(state => ({
          rules: state.rules.map(rule =>
            rule.id === id ? { ...rule, enabled: !rule.enabled } : rule
          ),
        }));
      },

      moveRule: (id, direction) => {
        set(state => {
          const rules = [...state.rules].sort((a, b) => a.priority - b.priority);
          const index = rules.findIndex(r => r.id === id);

          if (index === -1) return state;
          if (direction === "up" && index === 0) return state;
          if (direction === "down" && index === rules.length - 1) return state;

          const swapIndex = direction === "up" ? index - 1 : index + 1;
          [rules[index], rules[swapIndex]] = [rules[swapIndex], rules[index]];

          return {
            rules: rules.map((rule, i) => ({ ...rule, priority: i })),
          };
        });
      },

      clearRules: () => {
        set({ rules: [] });
      },
    }),
    {
      name: "color-rules",
    }
  )
);

export default useColorRules;
