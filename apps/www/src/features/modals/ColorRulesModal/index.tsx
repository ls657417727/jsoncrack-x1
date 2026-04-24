import React from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Group,
  Button,
  Text,
  Switch,
  ActionIcon,
  TextInput,
  Select,
  ColorInput,
  Paper,
  Badge,
  Tooltip,
  Divider,
  Box,
} from "@mantine/core";
import { event as gaEvent } from "nextjs-google-analytics";
import {
  AiOutlinePlus,
  AiOutlineDelete,
  AiOutlineEdit,
  AiOutlineArrowUp,
  AiOutlineArrowDown,
  AiOutlineEye,
  AiOutlineEyeInvisible,
} from "react-icons/ai";
import useColorRules, {
  type ColorRule,
  type MatchType,
  type MatchOperator,
} from "../../../store/useColorRules";

const MATCH_TYPE_OPTIONS = [
  { value: "key", label: "字段名 (Key)" },
  { value: "value", label: "字段值 (Value)" },
  { value: "type", label: "数据类型 (Type)" },
  { value: "path", label: "JSON 路径 (Path)" },
  { value: "parentKey", label: "父级字段名 (Parent Key)" },
  { value: "parentType", label: "父级类型 (Parent Type)" },
];

const MATCH_OPERATOR_OPTIONS = [
  { value: "equals", label: "等于 (=)" },
  { value: "notEquals", label: "不等于 (≠)" },
  { value: "contains", label: "包含" },
  { value: "notContains", label: "不包含" },
  { value: "startsWith", label: "开头为" },
  { value: "endsWith", label: "结尾为" },
  { value: "regex", label: "正则表达式" },
];

const DEFAULT_RULE: Omit<ColorRule, "id" | "priority"> = {
  name: "新规则",
  enabled: true,
  matchType: "key",
  matchValue: "",
  matchOperator: "contains",
  caseSensitive: false,
  backgroundColor: "",
  textColor: "",
  borderColor: "",
  keyColor: "",
};

interface RuleFormProps {
  rule: ColorRule | null;
  onSave: (rule: Omit<ColorRule, "id" | "priority">) => void;
  onCancel: () => void;
}

const RuleForm = ({ rule, onSave, onCancel }: RuleFormProps) => {
  const [formData, setFormData] = React.useState<Omit<ColorRule, "id" | "priority">>(
    rule ? { ...rule } : { ...DEFAULT_RULE }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(formData);
  };

  return (
    <form onSubmit={handleSubmit}>
      <Stack gap="md">
        <TextInput
          label="规则名称"
          placeholder="输入规则名称"
          value={formData.name}
          onChange={e => setFormData(prev => ({ ...prev, name: e.currentTarget.value }))}
          required
        />

        <Group grow>
          <Select
            label="匹配类型"
            data={MATCH_TYPE_OPTIONS}
            value={formData.matchType}
            onChange={value =>
              setFormData(prev => ({ ...prev, matchType: (value as MatchType) || "key" }))
            }
          />
          <Select
            label="匹配操作符"
            data={MATCH_OPERATOR_OPTIONS}
            value={formData.matchOperator}
            onChange={value =>
              setFormData(prev => ({
                ...prev,
                matchOperator: (value as MatchOperator) || "contains",
              }))
            }
          />
        </Group>

        <TextInput
          label="匹配值"
          placeholder={
            formData.matchOperator === "regex" ? "输入正则表达式，如: ^user_.*$" : "输入要匹配的值"
          }
          value={formData.matchValue}
          onChange={e => setFormData(prev => ({ ...prev, matchValue: e.currentTarget.value }))}
          required
        />

        <Group align="center">
          <Switch
            label="区分大小写"
            checked={formData.caseSensitive}
            onChange={e =>
              setFormData(prev => ({ ...prev, caseSensitive: e.currentTarget.checked }))
            }
          />
          <Switch
            label="启用规则"
            checked={formData.enabled}
            onChange={e => setFormData(prev => ({ ...prev, enabled: e.currentTarget.checked }))}
          />
        </Group>

        <Divider label="颜色样式" labelPosition="center" />

        <Group grow>
          <ColorInput
            label="背景颜色"
            placeholder="选择背景颜色"
            value={formData.backgroundColor || ""}
            onChange={value => setFormData(prev => ({ ...prev, backgroundColor: value }))}
          />
          <ColorInput
            label="边框颜色"
            placeholder="选择边框颜色"
            value={formData.borderColor || ""}
            onChange={value => setFormData(prev => ({ ...prev, borderColor: value }))}
          />
        </Group>

        <Group grow>
          <ColorInput
            label="文字颜色"
            placeholder="选择文字颜色"
            value={formData.textColor || ""}
            onChange={value => setFormData(prev => ({ ...prev, textColor: value }))}
          />
          <ColorInput
            label="字段名颜色"
            placeholder="选择字段名颜色"
            value={formData.keyColor || ""}
            onChange={value => setFormData(prev => ({ ...prev, keyColor: value }))}
          />
        </Group>

        <Group justify="right" mt="md">
          <Button variant="default" onClick={onCancel}>
            取消
          </Button>
          <Button type="submit" disabled={!formData.name || !formData.matchValue}>
            {rule ? "保存修改" : "添加规则"}
          </Button>
        </Group>
      </Stack>
    </form>
  );
};

const RuleItem = ({
  rule,
  index,
  total,
  onEdit,
  onDelete,
  onToggle,
  onMoveUp,
  onMoveDown,
}: {
  rule: ColorRule;
  index: number;
  total: number;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) => {
  const matchTypeLabel =
    MATCH_TYPE_OPTIONS.find(o => o.value === rule.matchType)?.label || rule.matchType;
  const operatorLabel =
    MATCH_OPERATOR_OPTIONS.find(o => o.value === rule.matchOperator)?.label || rule.matchOperator;

  return (
    <Paper
      p="sm"
      withBorder
      style={{
        opacity: rule.enabled ? 1 : 0.6,
        borderLeft: rule.borderColor ? `4px solid ${rule.borderColor}` : undefined,
        backgroundColor: rule.backgroundColor || undefined,
      }}
    >
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Stack gap="xs" style={{ flex: 1, minWidth: 0 }}>
          <Group gap="xs" align="center" wrap="nowrap">
            <Text fw={500} truncate>
              {rule.name}
            </Text>
            <Badge size="xs" color={rule.enabled ? "green" : "gray"}>
              {rule.enabled ? "已启用" : "已禁用"}
            </Badge>
            <Badge size="xs" color="blue">
              优先级: {rule.priority + 1}
            </Badge>
          </Group>
          <Text fz="xs" c="dimmed" truncate>
            {matchTypeLabel} {operatorLabel} "{rule.matchValue}"
            {rule.caseSensitive && " (区分大小写)"}
          </Text>
          <Group gap="xs">
            {rule.backgroundColor && (
              <Badge size="xs" variant="outline" style={{ backgroundColor: rule.backgroundColor }}>
                背景
              </Badge>
            )}
            {rule.borderColor && (
              <Badge
                size="xs"
                variant="outline"
                style={{ borderColor: rule.borderColor, color: rule.borderColor }}
              >
                边框
              </Badge>
            )}
            {rule.textColor && (
              <Badge size="xs" variant="outline" style={{ color: rule.textColor }}>
                文字
              </Badge>
            )}
            {rule.keyColor && (
              <Badge size="xs" variant="outline" style={{ color: rule.keyColor }}>
                字段名
              </Badge>
            )}
          </Group>
        </Stack>

        <Group gap="xs" wrap="nowrap">
          <Tooltip label={rule.enabled ? "禁用" : "启用"}>
            <ActionIcon size="sm" onClick={onToggle} variant="subtle">
              {rule.enabled ? <AiOutlineEye /> : <AiOutlineEyeInvisible />}
            </ActionIcon>
          </Tooltip>
          <Tooltip label="上移">
            <ActionIcon size="sm" onClick={onMoveUp} variant="subtle" disabled={index === 0}>
              <AiOutlineArrowUp />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="下移">
            <ActionIcon
              size="sm"
              onClick={onMoveDown}
              variant="subtle"
              disabled={index === total - 1}
            >
              <AiOutlineArrowDown />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="编辑">
            <ActionIcon size="sm" onClick={onEdit} variant="subtle" color="blue">
              <AiOutlineEdit />
            </ActionIcon>
          </Tooltip>
          <Tooltip label="删除">
            <ActionIcon size="sm" onClick={onDelete} variant="subtle" color="red">
              <AiOutlineDelete />
            </ActionIcon>
          </Tooltip>
        </Group>
      </Group>
    </Paper>
  );
};

export const ColorRulesModal = ({ opened, onClose }: ModalProps) => {
  const rules = useColorRules(state => state.rules);
  const addRule = useColorRules(state => state.addRule);
  const updateRule = useColorRules(state => state.updateRule);
  const deleteRule = useColorRules(state => state.deleteRule);
  const toggleRule = useColorRules(state => state.toggleRule);
  const moveRule = useColorRules(state => state.moveRule);
  const clearRules = useColorRules(state => state.clearRules);

  const [editingRule, setEditingRule] = React.useState<ColorRule | null>(null);
  const [showForm, setShowForm] = React.useState(false);

  const sortedRules = React.useMemo(
    () => [...rules].sort((a, b) => a.priority - b.priority),
    [rules]
  );

  const handleAddRule = () => {
    setEditingRule(null);
    setShowForm(true);
    gaEvent("open_color_rules_form");
  };

  const handleEditRule = (rule: ColorRule) => {
    setEditingRule(rule);
    setShowForm(true);
  };

  const handleSaveRule = (ruleData: Omit<ColorRule, "id" | "priority">) => {
    if (editingRule) {
      updateRule(editingRule.id, ruleData);
    } else {
      addRule(ruleData);
    }
    setShowForm(false);
    setEditingRule(null);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingRule(null);
  };

  const enabledCount = rules.filter(r => r.enabled).length;

  return (
    <Modal
      title={
        <Group justify="space-between" align="center">
          <Text fw={500}>规则着色管理</Text>
          <Badge size="sm">
            {enabledCount}/{rules.length} 条规则已启用
          </Badge>
        </Group>
      }
      size="lg"
      opened={opened}
      onClose={onClose}
      centered
      scrollAreaComponent={props => (
        <Box {...props} style={{ maxHeight: "80vh", overflow: "auto" }} />
      )}
    >
      <Stack gap="md">
        {showForm ? (
          <Paper p="md" withBorder>
            <Text fw={500} mb="md">
              {editingRule ? "编辑规则" : "新增规则"}
            </Text>
            <RuleForm rule={editingRule} onSave={handleSaveRule} onCancel={handleCancel} />
          </Paper>
        ) : (
          <>
            {sortedRules.length === 0 ? (
              <Paper p="xl" withBorder style={{ textAlign: "center" }}>
                <Text c="dimmed" mb="md">
                  暂无着色规则
                </Text>
                <Text fz="sm" c="dimmed" mb="lg">
                  规则着色可以让您通过配置规则为图中的不同节点设置不同颜色样式，便于更快识别关键字段、数据类型和路径模式。
                </Text>
                <Button leftSection={<AiOutlinePlus />} onClick={handleAddRule}>
                  添加第一条规则
                </Button>
              </Paper>
            ) : (
              <Stack gap="sm">
                {sortedRules.map((rule, index) => (
                  <RuleItem
                    key={rule.id}
                    rule={rule}
                    index={index}
                    total={sortedRules.length}
                    onEdit={() => handleEditRule(rule)}
                    onDelete={() => deleteRule(rule.id)}
                    onToggle={() => toggleRule(rule.id)}
                    onMoveUp={() => moveRule(rule.id, "up")}
                    onMoveDown={() => moveRule(rule.id, "down")}
                  />
                ))}
              </Stack>
            )}

            <Group justify="space-between" mt="md">
              <Button leftSection={<AiOutlinePlus />} onClick={handleAddRule} variant="light">
                添加规则
              </Button>
              <Group gap="xs">
                {rules.length > 0 && (
                  <Button variant="default" color="red" onClick={clearRules}>
                    清空所有
                  </Button>
                )}
                <Button onClick={onClose}>完成</Button>
              </Group>
            </Group>
          </>
        )}
      </Stack>
    </Modal>
  );
};
