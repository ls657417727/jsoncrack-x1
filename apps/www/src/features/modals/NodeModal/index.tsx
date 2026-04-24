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
  setValueByPath,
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
  value: string;
  error: string | null;
}

const getFieldInput = (field: EditField, state: FieldState, onChange: (value: string) => void) => {
  switch (field.type) {
    case "number":
      return (
        <NumberInput
          label={field.key !== null ? field.key : "Value"}
          value={state.value}
          onChange={val => onChange(String(val ?? ""))}
          error={state.error}
          placeholder="Enter a number"
          allowDecimal
          data-autofocus={field.key === null}
        />
      );

    case "boolean":
      return (
        <Select
          label={field.key !== null ? field.key : "Value"}
          value={state.value.toLowerCase()}
          onChange={val => onChange(val ?? "false")}
          data={[
            { label: "True", value: "true" },
            { label: "False", value: "false" },
          ]}
          error={state.error}
          data-autofocus={field.key === null}
        />
      );

    case "null":
      return (
        <TextInput
          label={field.key !== null ? field.key : "Value"}
          value="null"
          disabled
          description="Null values cannot be edited. Change the type to modify this field."
        />
      );

    case "string":
      return (
        <TextInput
          label={field.key !== null ? field.key : "Value"}
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.error}
          placeholder="Enter a string"
          data-autofocus={field.key === null}
        />
      );

    case "object":
      return (
        <Textarea
          label={field.key !== null ? field.key : "Value"}
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.error}
          placeholder='{"key": "value"}'
          minRows={4}
          autosize
          data-autofocus={field.key === null}
        />
      );

    case "array":
      return (
        <Textarea
          label={field.key !== null ? field.key : "Value"}
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.error}
          placeholder="[1, 2, 3]"
          minRows={4}
          autosize
          data-autofocus={field.key === null}
        />
      );

    default:
      return (
        <TextInput
          label={field.key !== null ? field.key : "Value"}
          value={state.value}
          onChange={e => onChange(e.currentTarget.value)}
          error={state.error}
          data-autofocus={field.key === null}
        />
      );
  }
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
    const editableFields = getEditableFields(json, nodeData.path, nodeData.text);

    const hasNested = nodeData.text.some(row => row.type === "object" || row.type === "array");
    setHasNestedObjects(hasNested);

    setFields(editableFields);

    const states: Record<string, FieldState> = {};
    editableFields.forEach(field => {
      const key = field.key ?? "__root__";
      states[key] = {
        value: formatValueForEdit(field.currentValue, field.type),
        error: null,
      };
    });
    setFieldStates(states);
  }, [opened, nodeData, getJson]);

  const handleFieldChange = (key: string | null, value: string) => {
    const fieldKey = key ?? "__root__";
    setFieldStates(prev => ({
      ...prev,
      [fieldKey]: { ...prev[fieldKey], value, error: null },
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

        const result = parseInputValue(state.value, field.type);

        if (!result.valid) {
          newFieldStates[fieldKey] = { ...state, error: result.error ?? "Invalid value" };
          hasErrors = true;
        } else {
          parsedJson = setValueByPath(parsedJson, field.path, result.value);
        }
      }

      setFieldStates(newFieldStates);

      if (hasErrors) {
        setSaving(false);
        return;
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
    const editableFields = getEditableFields(json, nodeData.path, nodeData.text);

    const states: Record<string, FieldState> = {};
    editableFields.forEach(field => {
      const key = field.key ?? "__root__";
      states[key] = {
        value: formatValueForEdit(field.currentValue, field.type),
        error: null,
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
                individually.
              </Alert>
            )}

            {hasEditableFields ? (
              <Group justify="right" mt="sm">
                <Button onClick={() => setEditMode(true)}>Edit</Button>
              </Group>
            ) : (
              <Text fz="xs" c="dimmed" ta="center" py="sm">
                No editable fields in this node. Nested objects and arrays must be edited from their
                child nodes.
              </Text>
            )}
          </>
        ) : (
          <>
            <Stack gap="sm">
              {fields.map(field => {
                const fieldKey = field.key ?? "__root__";
                const state = fieldStates[fieldKey];
                if (!state) return null;

                return (
                  <React.Fragment key={fieldKey}>
                    {getFieldInput(field, state, value => handleFieldChange(field.key, value))}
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
