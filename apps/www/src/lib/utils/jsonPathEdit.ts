import type { JSONPath } from "jsonc-parser";

export type EditType = "string" | "number" | "boolean" | "null" | "object" | "array";

export interface EditField {
  key: string | null;
  path: JSONPath;
  type: EditType;
  currentValue: string | number | boolean | null;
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
      if (typeof segment === "number" || !isNaN(Number(segment))) {
        current = current[Number(segment)];
      } else {
        return undefined;
      }
    } else if (typeof current === "object") {
      current = (current as Record<string, unknown>)[String(segment)];
    } else {
      return undefined;
    }
  }
  return current;
};

export const setValueByPath = (
  obj: Record<string, unknown> | unknown[],
  path: JSONPath,
  value: unknown
): Record<string, unknown> | unknown[] => {
  if (path.length === 0) {
    if (Array.isArray(obj) && Array.isArray(value)) return value;
    if (typeof obj === "object" && typeof value === "object" && value !== null) {
      return value as Record<string, unknown>;
    }
    return obj;
  }

  const result = Array.isArray(obj) ? [...obj] : { ...obj };
  let current: unknown = result;

  for (let i = 0; i < path.length - 1; i++) {
    const segment = path[i];
    const nextSegment = path[i + 1];

    if (current === null || current === undefined) break;

    const isNextIndex = typeof nextSegment === "number" || !isNaN(Number(nextSegment));
    const key = String(segment);

    if (Array.isArray(current)) {
      const index = Number(segment);
      if (current[index] === undefined || current[index] === null) {
        current[index] = isNextIndex ? [] : {};
      }
      current = isNextIndex
        ? [...(current[index] as unknown[])]
        : { ...(current[index] as object) };
    } else if (typeof current === "object") {
      const currentObj = current as Record<string, unknown>;
      if (currentObj[key] === undefined || currentObj[key] === null) {
        currentObj[key] = isNextIndex ? [] : {};
      }
      currentObj[key] = isNextIndex
        ? [...(currentObj[key] as unknown[])]
        : { ...(currentObj[key] as object) };
      current = currentObj[key];
    }
  }

  const lastSegment = path[path.length - 1];
  if (Array.isArray(current)) {
    current[Number(lastSegment)] = value;
  } else if (typeof current === "object" && current !== null) {
    (current as Record<string, unknown>)[String(lastSegment)] = value;
  }

  return result;
};

export const parseInputValue = (
  input: string,
  targetType: EditType
): { valid: boolean; value: unknown; error?: string } => {
  const trimmed = input.trim();

  switch (targetType) {
    case "string":
      return { valid: true, value: trimmed };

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

export const getEditableFields = (
  json: string,
  nodePath: JSONPath | undefined,
  nodeText: Array<{ key: string | null; value: string | number | null | boolean; type: string }>
): EditField[] => {
  if (!nodePath) return [];

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(json);
  } catch {
    return [];
  }

  const fields: EditField[] = [];

  nodeText.forEach(row => {
    if (row.type === "object" || row.type === "array") return;

    const fieldPath: JSONPath = row.key !== null ? [...nodePath, row.key] : [...nodePath];

    let currentValue: string | number | boolean | null;
    if (row.key !== null) {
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
    });
  });

  return fields;
};
