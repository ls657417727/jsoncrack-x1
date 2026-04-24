import React, { useCallback, useEffect, useRef } from "react";
import { LoadingOverlay } from "@mantine/core";
import styled from "styled-components";
import Editor, { type EditorProps, loader, type OnMount, useMonaco } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import useConfig from "../../store/useConfig";
import useFile from "../../store/useFile";
import useEditorPosition from "../../store/useEditorPosition";

loader.config({
  paths: {
    vs: "https://unpkg.com/monaco-editor@0.55.1/min/vs",
  },
});

const editorOptions: EditorProps["options"] = {
  tabSize: 2,
  formatOnType: true,
  minimap: { enabled: false },
  stickyScroll: { enabled: false },
  scrollBeyondLastLine: false,
  placeholder: "Start typing...",
};

const TextEditor = () => {
  const monaco = useMonaco();
  const contents = useFile(state => state.contents);
  const setContents = useFile(state => state.setContents);
  const setError = useFile(state => state.setError);
  const jsonSchema = useFile(state => state.jsonSchema);
  const getHasChanges = useFile(state => state.getHasChanges);
  const theme = useConfig(state => (state.darkmodeEnabled ? "vs-dark" : "light"));
  const fileType = useFile(state => state.format);
  const jsonDefaults = (monaco?.languages as any)?.json?.jsonDefaults as
    | { setDiagnosticsOptions: (options: unknown) => void }
    | undefined;
  const setEditor = useEditorPosition(state => state.setEditor);
  const sourcePosition = useEditorPosition(state => state.sourcePosition);
  const clearSourcePosition = useEditorPosition(state => state.clearSourcePosition);
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const decorationIdsRef = useRef<string[]>([]);
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  React.useEffect(() => {
    if (!jsonDefaults) return;

    jsonDefaults.setDiagnosticsOptions({
      validate: true,
      allowComments: true,
      enableSchemaRequest: true,
      ...(jsonSchema && {
        schemas: [
          {
            uri: "http://myserver/foo-schema.json",
            fileMatch: ["*"],
            schema: jsonSchema,
          },
        ],
      }),
    });
  }, [jsonDefaults, jsonSchema]);

  React.useEffect(() => {
    const beforeunload = (e: BeforeUnloadEvent) => {
      if (getHasChanges()) {
        const confirmationMessage =
          "Unsaved changes, if you leave before saving  your changes will be lost";

        (e || window.event).returnValue = confirmationMessage; //Gecko + IE
        return confirmationMessage;
      }
    };

    window.addEventListener("beforeunload", beforeunload);

    return () => {
      window.removeEventListener("beforeunload", beforeunload);
    };
  }, [getHasChanges]);

  const clearHighlight = useCallback(() => {
    const model = editorRef.current?.getModel();
    if (model && decorationIdsRef.current.length > 0) {
      model.deltaDecorations(decorationIdsRef.current, []);
      decorationIdsRef.current = [];
    }
  }, []);

  const addHighlight = useCallback(
    (position: { lineNumber: number; column: number; endLineNumber?: number; endColumn?: number }) => {
      const editor = editorRef.current;
      const model = editor?.getModel();
      if (!model || !editor) return;

      clearHighlight();

      const range = {
        startLineNumber: position.lineNumber,
        startColumn: position.column,
        endLineNumber: position.endLineNumber ?? position.lineNumber,
        endColumn: position.endColumn ?? position.column,
      };

      const decorations: editor.IModelDeltaDecoration[] = [
        {
          range,
          options: {
            inlineClassName: "source-highlight",
            className: "source-highlight-line",
            isWholeLine: false,
          },
        },
      ];

      decorationIdsRef.current = model.deltaDecorations(decorationIdsRef.current, decorations);

      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
      highlightTimeoutRef.current = setTimeout(() => {
        clearHighlight();
      }, 3000);
    },
    [clearHighlight]
  );

  React.useEffect(() => {
    if (!sourcePosition) return;

    const editor = editorRef.current;
    if (!editor) return;

    const revealRange = {
      startLineNumber: sourcePosition.lineNumber,
      startColumn: sourcePosition.column,
      endLineNumber: sourcePosition.endLineNumber ?? sourcePosition.lineNumber,
      endColumn: sourcePosition.endColumn ?? sourcePosition.column,
    };

    try {
      editor.revealRangeInCenter(revealRange, 1 as any);
      addHighlight(sourcePosition);
    } catch (error) {
      console.error("Failed to reveal range in editor:", error);
    }

    clearSourcePosition();
  }, [sourcePosition, addHighlight, clearSourcePosition]);

  const handleMount: OnMount = useCallback(
    editor => {
      editorRef.current = editor;
      setEditor(editor);
      editor.onDidPaste(() => {
        editor.getAction("editor.action.formatDocument")?.run();
      });

      return () => {
        editorRef.current = null;
        setEditor(null);
        if (highlightTimeoutRef.current) {
          clearTimeout(highlightTimeoutRef.current);
        }
      };
    },
    [setEditor]
  );

  return (
    <StyledEditorWrapper>
      <StyledWrapper>
        <Editor
          height="100%"
          language={fileType}
          theme={theme}
          value={contents}
          options={editorOptions}
          onMount={handleMount}
          onValidate={errors => setError(errors[0]?.message || "")}
          onChange={contents => setContents({ contents, skipUpdate: true })}
          loading={<LoadingOverlay visible />}
        />
      </StyledWrapper>
    </StyledEditorWrapper>
  );
};

export default TextEditor;

const StyledEditorWrapper = styled.div`
  display: flex;
  flex-direction: column;
  height: 100%;
  user-select: none;

  .source-highlight {
    background-color: rgba(255, 200, 0, 0.4) !important;
    border-radius: 2px;
    animation: highlight-pulse 0.5s ease-in-out 3;
  }

  .source-highlight-line {
    background-color: rgba(255, 200, 0, 0.15) !important;
  }

  @keyframes highlight-pulse {
    0%,
    100% {
      background-color: rgba(255, 200, 0, 0.4);
    }
    50% {
      background-color: rgba(255, 200, 0, 0.7);
    }
  }
`;

const StyledWrapper = styled.div`
  display: grid;
  height: 100%;
  grid-template-columns: 100%;
  grid-template-rows: minmax(0, 1fr);
`;
