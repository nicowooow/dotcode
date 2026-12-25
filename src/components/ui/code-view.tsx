import { useEffect, useMemo, useRef } from "react";
import styles from "../../assets/css/editor.module.css";
import type { IWorkspaceFile } from "../layout/interfaces/workbench";
import { highlight } from "./utils/highlight";

interface CodeViewProps {
  file: IWorkspaceFile;
  cursorLine: number;
  onLineClick: (line: number) => void;
}

/** Vista del código, por ahora de solo lectura: números de línea y color. */
export function CodeView({ file, cursorLine, onLineClick }: CodeViewProps) {
  const lines = useMemo(() => {
    const isCode = file.language !== "Markdown";
    return isCode
      ? highlight(file.content)
      : file.content.split("\n").map((text) => [{ kind: "plain" as const, text }]);
  }, [file]);

  const codeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    codeRef.current?.children[cursorLine - 1]?.scrollIntoView({ block: "nearest" });
  }, [file, cursorLine]);

  return (
    <div className={styles.codeScroll} tabIndex={0} aria-label={`Código de ${file.path}`}>
      <div ref={codeRef} className={styles.code}>
        {lines.map((tokens, index) => (
          <div
            key={index}
            className={styles.line}
            data-active={index + 1 === cursorLine || undefined}
            onClick={() => onLineClick(index + 1)}
          >
            <span className={styles.lineNumber}>{index + 1}</span>
            <code>
              {tokens.map((token, position) => (
                <span key={position} className={styles[token.kind]}>
                  {token.text}
                </span>
              ))}
            </code>
          </div>
        ))}
      </div>
    </div>
  );
}
