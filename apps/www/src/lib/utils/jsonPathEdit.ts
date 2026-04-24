import type { JSONPath } from "jsonc-parser";

export type EditType = "string" | "number" | "boolean" | "null" | "object" | "array";

export interface EditField {
  key: string | null;
  path: JSONPath;
  type: EditType;
  currentValue: string | number | boolean | null | object | unknown[];
  parentType: "object" | "array" | "root";
  isContainer: boolean;
  childrenCount?: number;
}

export const getEditType = (type: string): EditType => {
  if (type === "object" || type === "array") return type as EditType;
  return type as EditType;
};

export const getValueByPath = (obj: unknown, path: JSONPath): unknown => {
  let current: unknown = obj;
  for (const segment of path) {
    if (current === null || current === undefined) return undefined;
    if (Array.isArray(current)) {
      const index = typeof segment === "number" ? segment : Number(segment);
      if (isNaN(index)) return undefined;
      current = current[index];
    } else if (typeof current === "object") {
      current = (current as Record<string, unknown>)[String(segment)];
    } else {
      return undefined;
    }
  }
  return current;
};

const deepClone = <T>(obj: T): T => {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(item => deepClone(item)) as unknown as T;
  if (typeof obj === "object") {
    const cloned = {} as Record<string, unknown>;
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      cloned[key] = deepClone(value);
    }
    return cloned as T;
  }
  return obj;
};

export const setValueByPath = (
  obj: Record<string, unknown> | unknown[],
  path: JSONPath,
  value: unknown
): Record<string, unknown> | unknown[] => {
  const cloned = deepClone(obj);

  if (path.length === 0) {
    if (Array.isArray(value)) return value;
    if (typeof value === "object" && value !== null) return value as Record<string, unknown>;
    return cloned;
  }

  let current: unknown = cloned;

  for (let i = 0; i < path.length - 1; i++) {
    const segment = path[i];
    if (current === null || current === undefined) break;

    if (Array.isArray(current)) {
      const index = typeof segment === "number" ? segment : Number(segment);
      if (isNaN(index)) break;
      if (current[index] === null || current[index] === undefined) {
        current[index] = {};
      }
      current = current[index];
    } else if (typeof current === "object") {
      const key = String(segment);
      const currentObj = current as Record<string, unknown>;
      if (currentObj[key] === null || currentObj[key] === undefined) {
        currentObj[key] = {};
      }
      current = currentObj[key];
    }
  }

  const lastSegment = path[path.length - 1];
  if (Array.isArray(current)) {
    const index = typeof lastSegment === "number" ? lastSegment : Number(lastSegment);
    if (!isNaN(index)) {
      current[index] = value;
    }
  } else if (typeof current === "object" && current !== null) {
    (current as Record<string, unknown>)[String(lastSegment)] = value;
  }

  return cloned;
};

export const renameKeyInObject = (
  obj: Record<string, unknown> | unknown[],
  path: JSONPath,
  oldKey: string,
  newKey: string
): Record<string, unknown> | unknown[] => {
  const cloned = deepClone(obj);

  if (oldKey === newKey) return cloned;

  let current: unknown = cloned;

  for (const segment of path) {
    if (current === null || current === undefined) break;
    if (Array.isArray(current)) {
      const index = typeof segment === "number" ? segment : Number(segment);
      if (isNaN(index)) break;
      current = current[index];
    } else if (typeof current === "object") {
      current = (current as Record<string, unknown>)[String(segment)];
    }
  }

  if (current && typeof current === "object" && !Array.isArray(current)) {
    const currentObj = current as Record<string, unknown>;
    if (
      Object.prototype.hasOwnProperty.call(currentObj, oldKey) &&
      !Object.prototype.hasOwnProperty.call(currentObj, newKey)
    ) {
      const keys = Object.keys(currentObj);
      const newObj: Record<string, unknown> = {};

      for (const key of keys) {
        if (key === oldKey) {
          newObj[newKey] = currentObj[oldKey];
        } else {
          newObj[key] = currentObj[key];
        }
      }

      for (const key of keys) {
        delete currentObj[key];
      }

      for (const [key, value] of Object.entries(newObj)) {
        currentObj[key] = value;
      }
    }
  }

  return cloned;
};

export const parseInputValue = (
  input: string,
  targetType: EditType
): { valid: boolean; value: unknown; error?: string } => {
  const trimmed = input.trim();

  switch (targetType) {
    case "string":
      return { valid: true, value: input };

    case "number": {
      if (trimmed === "") return { valid: false, value: 0, error: "Number cannot be empty" };
      const num = Number(trimmed);
      if (isNaN(num)) return { valid: false, value: 0, error: "Invalid number" };
      return { valid: true, value: num };
    }

    case "boolean": {
      const lower = trimmed.toLowerCase();
      if (lower === "true") return { valid: true, value: true };
      if (lower === "false") return { valid: true, value: false };
      return { valid: false, value: false, error: 'Boolean must be "true" or "false"' };
    }

    case "null":
      if (trimmed.toLowerCase() === "null" || trimmed === "") {
        return { valid: true, value: null };
      }
      return { valid: false, value: null, error: 'Null type must be "null" or empty' };

    case "object":
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
          return { valid: false, value: {}, error: "Input is not a valid JSON object" };
        }
        return { valid: true, value: parsed };
      } catch {
        return { valid: false, value: {}, error: "Invalid JSON object" };
      }

    case "array":
      try {
        const parsed = JSON.parse(trimmed);
        if (!Array.isArray(parsed)) {
          return { valid: false, value: [], error: "Input is not a valid JSON array" };
        }
        return { valid: true, value: parsed };
      } catch {
        return { valid: false, value: [], error: "Invalid JSON array" };
      }

    default:
      return { valid: false, value: undefined, error: "Unknown type" };
  }
};

export const formatValueForEdit = (value: unknown, type: EditType): string => {
  if (type === "string") {
    return String(value ?? "");
  }
  if (type === "number") {
    return String(value ?? "");
  }
  if (type === "boolean") {
    return String(value ?? "false");
  }
  if (type === "null") {
    return "null";
  }
  if (type === "object" || type === "array") {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return "";
    }
  }
  return String(value ?? "");
};

export const formatContainerDisplay = (type: EditType, count?: number): string => {
  if (type === "object") {
    return `{${count ?? 0} keys}`;
  }
  if (type === "array") {
    return `[${count ?? 0} items]`;
  }
  return "";
};

export const getParentType = (nodeData: {
  parentType?: string;
  path?: JSONPath;
}): "object" | "array" | "root" => {
  if (nodeData.parentType === "array") return "array";
  if (nodeData.parentType === "object") return "object";
  if (!nodeData.path || nodeData.path.length === 0) return "root";
  return "object";
};

export const getEditableFields = (
  json: string,
  nodeData: {
    path?: JSONPath;
    parentType?: string;
    text: Array<{
      key: string | null;
      value: string | number | null | boolean;
      type: string;
      childrenCount?: number;
    }>;
  }
): EditField[] => {
  if (!nodeData.path) return [];

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(json);
  } catch {
    return [];
  }

  const parentType = getParentType(nodeData);
  const fields: EditField[] = [];

  nodeData.text.forEach(row => {
    const isContainer = row.type === "object" || row.type === "array";

    const fieldPath: JSONPath =
      row.key !== null ? [...nodeData.path!, row.key] : [...nodeData.path!];

    let currentValue: string | number | boolean | null | object | unknown[];
    if (isContainer) {
      currentValue = getValueByPath(parsedJson, fieldPath) as object | unknown[];
    } else if (row.key !== null) {
      const valueFromPath = getValueByPath(parsedJson, fieldPath);
      currentValue = valueFromPath as string | number | boolean | null;
    } else {
      currentValue = row.value;
    }

    fields.push({
      key: row.key,
      path: fieldPath,
      type: getEditType(row.type),
      currentValue,
      parentType,
      isContainer,
      childrenCount: row.childrenCount,
    });
  });

  return fields;
};

export const isValidKeyName = (key: string): boolean => {
  return key.trim().length > 0;
};
