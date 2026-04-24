import type { JSONPath, Node } from "jsonc-parser";
import { findNodeAtLocation, parseTree } from "jsonc-parser";

export interface SourcePosition {
  lineNumber: number;
  column: number;
  endLineNumber?: number;
  endColumn?: number;
  offset: number;
  length: number;
}

function offsetToLineColumn(text: string, offset: number): { lineNumber: number; column: number } {
  const lines = text.slice(0, offset).split("\n");
  const lineNumber = lines.length;
  const column = lines[lines.length - 1].length + 1;
  return { lineNumber, column };
}

export function findNodePositionByPath(
  jsonText: string,
  path: JSONPath | undefined
): SourcePosition | null {
  if (!path || path.length === 0) {
    return {
      lineNumber: 1,
      column: 1,
      offset: 0,
      length: jsonText.length,
    };
  }

  try {
    const errors: { error: number; offset: number; length: number }[] = [];
    const rootNode = parseTree(jsonText, errors);

    if (!rootNode) return null;

    const targetNode = findNodeAtLocation(rootNode, path);
    if (!targetNode) return null;

    let nodeToUse: Node = targetNode;
    if (targetNode.type === "property" && targetNode.children && targetNode.children.length >= 1) {
      nodeToUse = targetNode.children[0];
    }

    if (targetNode.type === "property" && targetNode.parent) {
      const parent = targetNode.parent;
      if (parent.type === "object" || parent.type === "array") {
        nodeToUse = targetNode;
      }
    }

    const startPos = offsetToLineColumn(jsonText, nodeToUse.offset);
    const endPos = offsetToLineColumn(jsonText, nodeToUse.offset + nodeToUse.length);

    return {
      lineNumber: startPos.lineNumber,
      column: startPos.column,
      endLineNumber: endPos.lineNumber,
      endColumn: endPos.column,
      offset: nodeToUse.offset,
      length: nodeToUse.length,
    };
  } catch {
    return null;
  }
}

export function findPropertyPositionByPath(
  jsonText: string,
  path: JSONPath | undefined,
  propertyName: string | null
): SourcePosition | null {
  if (!path) return findNodePositionByPath(jsonText, path);

  if (propertyName !== null && path.length > 0) {
    const parentPath = path.slice(0, -1);
    try {
      const errors: { error: number; offset: number; length: number }[] = [];
      const rootNode = parseTree(jsonText, errors);

      if (!rootNode) return findNodePositionByPath(jsonText, path);

      const parentNode =
        parentPath.length === 0 ? rootNode : findNodeAtLocation(rootNode, parentPath);

      if (parentNode && parentNode.type === "object" && parentNode.children) {
        for (const child of parentNode.children) {
          if (child.type === "property" && child.children && child.children.length >= 1) {
            const keyNode = child.children[0];
            if (keyNode.value === propertyName) {
              const startPos = offsetToLineColumn(jsonText, keyNode.offset);
              const endPos = offsetToLineColumn(jsonText, keyNode.offset + keyNode.length);

              return {
                lineNumber: startPos.lineNumber,
                column: startPos.column,
                endLineNumber: endPos.lineNumber,
                endColumn: endPos.column,
                offset: keyNode.offset,
                length: keyNode.length,
              };
            }
          }
        }
      }
    } catch {
      // Fall through to default behavior
    }
  }

  return findNodePositionByPath(jsonText, path);
}
