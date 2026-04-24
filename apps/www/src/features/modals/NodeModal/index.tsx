import React from "react";
import type { ModalProps } from "@mantine/core";
import {
  Modal,
  Stack,
  Text,
  ScrollArea,
  Flex,
  CloseButton,
  TextInput,
  NumberInput,
  Select,
  Button,
  Group,
  Textarea,
  Divider,
  Alert,
} from "@mantine/core";
import { CodeHighlight } from "@mantine/code-highlight";
import type { NodeData } from "jsoncrack-react";
import toast from "react-hot-toast";
import {
  type EditField,
  formatValueForEdit,
  getEditableFields,
  parseInputValue,
  renameKeyInObject,
  setValueByPath,
  isValidKeyName,
  formatContainerDisplay,
} from "../../../lib/utils/jsonPathEdit";
import useFile from "../../../store/useFile";
import useJson from "../../../store/useJson";
import useGraph from "../../editor/views/GraphView/stores/useGraph";

const normalizeNodeData = (nodeRows: NodeData["text"]) => {
  if (!nodeRows || nodeRows.length === 0) return "{}";
  if (nodeRows.length === 1 && !nodeRows[0].key) return `${nodeRows[0].value}`;

  const obj = {};
  nodeRows?.forEach(row => {
    if (row.type !== "array" && row.type !== "object") {
      if (row.key) obj[row.key] = row.value;
    }
  });
  return JSON.stringify(obj, null, 2);
};

const jsonPathToString = (path?: NodeData["path"]) => {
  if (!path || path.length === 0) return "$";
  const segments = path.map(seg => (typeof seg === "number" ? seg : `"${seg}"`));
  return `$[${segments.join("][")}]`;
};

interface FieldState {
  key: string | null;
  originalKey: string | null;
  value: string;
  keyError: string | null;
  valueError: string | null;
}

interface FieldInputProps {
  field: EditField;
  state: FieldState;
  onKeyChange: (value: string) => void;
  onValueChange: (value: string) => void;
}

const getValueInput = (field: EditField, state: FieldState, onChange: (value: string) => void) => {
  if (field.isContainer) {
    return (
      <TextInput
        label="Value"
        value={formatContainerDisplay(field.type, field.childrenCount)}
        disabled
        description="Nested objects and arrays can only have their key edited. Click on the child node to edit its contents."
      />
    );
  }

  switch (field.type) {
    case "number":
      return (
        <NumberInput
          label="Value"
          value={state.value}
          onChange={val => onChange(String(val ?? ""))}
          error={state.valueError}
          placeholder="Enter a number"
          allowDecimal
          data-autofocus={field.key === null}
        />
      );

    case "boolean":
      return (
        <Select
          label="Value"
          value={state.value.toLowerCase()}
          onChange={val => onChange(val ?? "false")}
          data={[
            { label: "True", value: "true" },
            { label: "False", value: "false" },
          ]}
          error={state.valueError}
          data-autofocus={field.key === null}
        />
      );

    case "null":
      return (
        <TextInput
          label="Value"
          value="null"
          disabled
          description="Null values cannot be edited."
        />
      );

    case "string":
      return (
        <TextInput
          label="Value"
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.valueError}
          placeholder="Enter a string"
          data-autofocus={field.key === null}
        />
      );

    case "object":
      return (
        <Textarea
          label="Value"
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.valueError}
          placeholder='{"key": "value"}'
          minRows={4}
          autosize
          data-autofocus={field.key === null}
        />
      );

    case "array":
      return (
        <Textarea
          label="Value"
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.valueError}
          placeholder="[1, 2, 3]"
          minRows={4}
          autosize
          data-autofocus={field.key === null}
        />
      );

    default:
      return (
        <TextInput
          label="Value"
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.valueError}
          data-autofocus={field.key === null}
        />
      );
  }
};

const FieldEditor = ({ field, state, onKeyChange, onValueChange }: FieldInputProps) => {
  const canEditKey = field.parentType === "object" && field.key !== null;

  if (canEditKey) {
    return (
      <Stack gap="xs">
        <TextInput
          label="Key"
          value={state.key ?? ""}
          onChange={e => onKeyChange(e.currentTarget.value)}
          error={state.keyError}
          placeholder="Enter a key name"
        />
        {getValueInput(field, state, onValueChange)}
      </Stack>
    );
  }

  return getValueInput(field, state, onValueChange);
};

export const NodeModal = ({ opened, onClose }: ModalProps) => {
  const nodeData = useGraph(state => state.selectedNode);
  const getJson = useJson(state => state.getJson);
  const setContents = useFile(state => state.setContents);

  const [editMode, setEditMode] = React.useState(false);
  const [fields, setFields] = React.useState<EditField[]>([]);
  const [fieldStates, setFieldStates] = React.useState<Record<string, FieldState>>({});
  const [saving, setSaving] = React.useState(false);
  const [hasNestedObjects, setHasNestedObjects] = React.useState(false);

  React.useEffect(() => {
    if (!opened) {
      setEditMode(false);
      setFields([]);
      setFieldStates({});
      setSaving(false);
      setHasNestedObjects(false);
      return;
    }

    if (!nodeData) return;

    const json = getJson();
    const editableFields = getEditableFields(json, nodeData);

    const hasNested = nodeData.text.some(row => row.type === "object" || row.type === "array");
    setHasNestedObjects(hasNested);

    setFields(editableFields);

    const states: Record<string, FieldState> = {};
    editableFields.forEach(field => {
      const key = field.key ?? "__root__";
      states[key] = {
        key: field.key,
        originalKey: field.key,
        value: field.isContainer
          ? formatContainerDisplay(field.type, field.childrenCount)
          : formatValueForEdit(field.currentValue, field.type),
        keyError: null,
        valueError: null,
      };
    });
    setFieldStates(states);
  }, [opened, nodeData, getJson]);

  const handleKeyChange = (originalKey: string | null, newKey: string) => {
    const fieldKey = originalKey ?? "__root__";
    setFieldStates(prev => ({
      ...prev,
      [fieldKey]: { ...prev[fieldKey], key: newKey, keyError: null },
    }));
  };

  const handleValueChange = (originalKey: string | null, value: string) => {
    const fieldKey = originalKey ?? "__root__";
    setFieldStates(prev => ({
      ...prev,
      [fieldKey]: { ...prev[fieldKey], value, valueError: null },
    }));
  };

  const handleSave = async () => {
    if (!nodeData || fields.length === 0) return;

    setSaving(true);

    try {
      const json = getJson();
      let parsedJson = JSON.parse(json);

      let hasErrors = false;
      const newFieldStates = { ...fieldStates };

      for (const field of fields) {
        const fieldKey = field.key ?? "__root__";
        const state = newFieldStates[fieldKey];

        if (!state) continue;

        if (field.parentType === "object" && field.key !== null) {
          const newKey = state.key;
          if (newKey === null || !isValidKeyName(newKey)) {
            newFieldStates[fieldKey] = { ...state, keyError: "Key cannot be empty" };
            hasErrors = true;
          }
        }

        if (!field.isContainer) {
          const result = parseInputValue(state.value, field.type);

          if (!result.valid) {
            newFieldStates[fieldKey] = { ...state, valueError: result.error ?? "Invalid value" };
            hasErrors = true;
          }
        }
      }

      setFieldStates(newFieldStates);

      if (hasErrors) {
        setSaving(false);
        return;
      }

      for (const field of fields) {
        const fieldKey = field.key ?? "__root__";
        const state = newFieldStates[fieldKey];

        if (!state) continue;

        if (field.parentType === "object" && field.key !== null && state.originalKey !== null) {
          const newKey = state.key;
          if (newKey !== null && newKey !== state.originalKey) {
            const parentPath = field.path.slice(0, -1);
            parsedJson = renameKeyInObject(parsedJson, parentPath, state.originalKey, newKey);
          }
        }
      }

      for (const field of fields) {
        const fieldKey = field.key ?? "__root__";
        const state = newFieldStates[fieldKey];

        if (!state) continue;

        if (!field.isContainer) {
          const result = parseInputValue(state.value, field.type);

          if (result.valid) {
            let targetPath = [...field.path];

            if (
              field.parentType === "object" &&
              field.key !== null &&
              state.key !== null &&
              state.key !== field.key
            ) {
              targetPath = [...field.path.slice(0, -1), state.key];
            }

            parsedJson = setValueByPath(parsedJson, targetPath, result.value);
          }
        }
      }

      const updatedJson = JSON.stringify(parsedJson, null, 2);

      setContents({ contents: updatedJson });

      toast.success("Node updated successfully!");
      onClose();
    } catch (error) {
      console.error("Error saving node:", error);
      toast.error("Failed to update node. The data may be invalid.");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditMode(false);

    if (!nodeData) return;

    const json = getJson();
    const editableFields = getEditableFields(json, nodeData);

    const states: Record<string, FieldState> = {};
    editableFields.forEach(field => {
      const key = field.key ?? "__root__";
      states[key] = {
        key: field.key,
        originalKey: field.key,
        value: field.isContainer
          ? formatContainerDisplay(field.type, field.childrenCount)
          : formatValueForEdit(field.currentValue, field.type),
        keyError: null,
        valueError: null,
      };
    });
    setFieldStates(states);
  };

  const hasEditableFields = fields.length > 0;

  return (
    <Modal size="auto" opened={opened} onClose={onClose} centered withCloseButton={false}>
      <Stack pb="sm" gap="sm" maw={600}>
        <Flex justify="space-between" align="center">
          <Text fz="xs" fw={500}>
            {editMode ? "Edit Node" : "Content"}
          </Text>
          <CloseButton onClick={onClose} />
        </Flex>

        {!editMode ? (
          <>
            <ScrollArea.Autosize mah={250}>
              <CodeHighlight
                code={normalizeNodeData(nodeData?.text ?? [])}
                miw={350}
                maw={600}
                language="json"
                withCopyButton
              />
            </ScrollArea.Autosize>

            {hasNestedObjects && (
              <Alert color="blue" variant="light" fz="xs">
                This node contains nested objects/arrays. Click on child nodes to edit them
                individually. You can also edit the keys of nested objects/arrays in this node.
              </Alert>
            )}

            {hasEditableFields ? (
              <Group justify="right" mt="sm">
                <Button onClick={() => setEditMode(true)}>Edit</Button>
              </Group>
            ) : (
              <Text fz="xs" c="dimmed" ta="center" py="sm">
                No editable fields in this node.
              </Text>
            )}
          </>
        ) : (
          <>
            <Stack gap="md">
              {fields.map(field => {
                const fieldKey = field.key ?? "__root__";
                const state = fieldStates[fieldKey];
                if (!state) return null;

                return (
                  <React.Fragment key={fieldKey}>
                    <FieldEditor
                      field={field}
                      state={state}
                      onKeyChange={value => handleKeyChange(field.key, value)}
                      onValueChange={value => handleValueChange(field.key, value)}
                    />
                    {fields.length > 1 && <Divider my="xs" />}
                  </React.Fragment>
                );
              })}
            </Stack>

            <Divider my="xs" />

            <Group justify="right">
              <Button variant="default" onClick={handleCancel}>
                Cancel
              </Button>
              <Button onClick={handleSave} loading={saving} disabled={saving}>
                Save Changes
              </Button>
            </Group>
          </>
        )}

        <Divider my="xs" />

        <Text fz="xs" fw={500}>
          JSON Path
        </Text>
        <ScrollArea.Autosize>
          <CodeHighlight
            code={jsonPathToString(nodeData?.path)}
            miw={350}
            language="json"
            copyLabel="Copy to clipboard"
            copiedLabel="Copied to clipboard"
            withCopyButton
          />
        </ScrollArea.Autosize>
      </Stack>
    </Modal>
  );
};
