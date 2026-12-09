import React, { useCallback, useMemo } from 'react';
import Editor, { type BeforeMount, type EditorProps, type OnMount } from '@monaco-editor/react';

const DEFAULT_FONT_FAMILY = "'JetBrains Mono', Consolas, 'Courier New', monospace";
const DEFAULT_FONT_SIZE = 13;

/**
 * Shared Monaco editor wrapper that ensures webfont metrics are remeasured
 * once JetBrains Mono finishes loading, preventing cursor/text misalignment.
 */
export const CodeEditor: React.FC<EditorProps> = ({
  options,
  beforeMount,
  onMount,
  ...props
}) => {
  const mergedOptions = useMemo(
    () => ({
      fontSize: DEFAULT_FONT_SIZE,
      fontFamily: DEFAULT_FONT_FAMILY,
      fontLigatures: false,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      lineNumbers: 'on' as const,
      automaticLayout: true,
      ...options,
    }),
    [options]
  );

  const fontSize = mergedOptions.fontSize ?? DEFAULT_FONT_SIZE;

  const loadEditorFonts = useCallback(() => {
    if (typeof document === 'undefined' || !('fonts' in document)) {
      return Promise.resolve();
    }
    return Promise.allSettled([
      document.fonts.load(`400 ${fontSize}px "JetBrains Mono"`),
      document.fonts.load(`500 ${fontSize}px "JetBrains Mono"`),
      document.fonts.load(`700 ${fontSize}px "JetBrains Mono"`),
    ]);
  }, [fontSize]);

  const handleBeforeMount: BeforeMount = useCallback(
    (monaco) => {
      void loadEditorFonts();
      beforeMount?.(monaco);
    },
    [beforeMount, loadEditorFonts]
  );

  const handleMount: OnMount = useCallback(
    (editor, monaco) => {
      let disposed = false;

      const remeasure = () => {
        if (disposed) return;
        requestAnimationFrame(() => {
          if (disposed) return;
          monaco.editor.remeasureFonts();
          editor.layout();
        });
      };

      void loadEditorFonts().then(remeasure);

      if (typeof document !== 'undefined' && 'fonts' in document) {
        void document.fonts.ready.then(remeasure);
        document.fonts.addEventListener('loadingdone', remeasure);
      }

      const disposable = editor.onDidDispose(() => {
        disposed = true;
        if (typeof document !== 'undefined' && 'fonts' in document) {
          document.fonts.removeEventListener('loadingdone', remeasure);
        }
        disposable.dispose();
      });

      onMount?.(editor, monaco);
    },
    [loadEditorFonts, onMount]
  );

  return (
    <Editor
      {...props}
      options={mergedOptions}
      beforeMount={handleBeforeMount}
      onMount={handleMount}
    />
  );
};
