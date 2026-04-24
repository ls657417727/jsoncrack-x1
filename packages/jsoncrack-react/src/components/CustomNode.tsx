import React from "react";
import type { NodeProps } from "reaflow";
import { Node } from "reaflow";
import type { NodeData } from "../types";
import { useColorRulesContext } from "./ColorRulesContext";
import { ObjectNode } from "./ObjectNode";
import { TextNode } from "./TextNode";

type CustomNodeProps = NodeProps<NodeData> & {
  onNodeClick?: (node: NodeData) => void;
};

const CustomNodeBase = ({ onNodeClick, ...nodeProps }: CustomNodeProps) => {
  const { getNodeStyle } = useColorRulesContext();
  const nodeData = nodeProps.properties as NodeData;
  const nodeStyle = getNodeStyle(nodeData);

  const handleNodeClick = React.useCallback(
    (_: React.MouseEvent<SVGGElement, MouseEvent>, data: NodeData) => {
      onNodeClick?.(data);
    },
    [onNodeClick]
  );

  const defaultStroke = "var(--node-stroke)";
  const defaultFill = "var(--node-fill)";
  const strokeColor = nodeStyle?.borderColor ?? defaultStroke;
  const fillColor = nodeStyle?.backgroundColor ?? defaultFill;

  return (
    <Node
      {...nodeProps}
      onClick={handleNodeClick as any}
      animated={false}
      label={null as any}
      onEnter={event => {
        event.currentTarget.style.stroke = "#3B82F6";
      }}
      onLeave={event => {
        event.currentTarget.style.stroke = strokeColor;
      }}
      style={{
        fill: fillColor,
        stroke: strokeColor,
        strokeWidth: nodeStyle?.borderColor ? 2 : 1,
      }}
    >
      {({ node, x, y }) => {
        if (nodeData.text[0]?.key == null) {
          return <TextNode node={nodeData} x={x} y={y} />;
        }

        return <ObjectNode node={node as NodeData} x={x} y={y} />;
      }}
    </Node>
  );
};

export const CustomNode = React.memo(CustomNodeBase);
