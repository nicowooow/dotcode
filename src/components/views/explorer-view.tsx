import { useState, type CSSProperties } from "react";
import styles from "../../assets/css/views.module.css";
import { useWorkbench } from "../../feature/workbench/workbench-context";
import type { IWorkspaceFile } from "../layout/interfaces/workbench";
import { FileIcon, FolderIcon } from "../ui/file-icon";

interface TreeNode {
  name: string;
  path: string;
  file?: IWorkspaceFile;
  children: TreeNode[];
}

/** Convierte la lista plana de rutas en árbol, con las carpetas primero. */
function buildTree(files: IWorkspaceFile[]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", children: [] };
  for (const file of files) {
    let node = root;
    const parts = file.path.split("/");
    parts.forEach((name, index) => {
      const path = parts.slice(0, index + 1).join("/");
      let child = node.children.find((item) => item.path === path);
      if (!child) {
        child = { name, path, children: [] };
        node.children.push(child);
      }
      if (index === parts.length - 1) child.file = file;
      node = child;
    });
  }
  const sort = (nodes: TreeNode[]) => {
    nodes.sort(
      (a, b) => Number(!!a.file) - Number(!!b.file) || a.name.localeCompare(b.name),
    );
    nodes.forEach((node) => sort(node.children));
    return nodes;
  };
  return sort(root.children);
}

/** Árbol de archivos del proyecto. */
export function ExplorerView() {
  const { files, activeFile, openFile } = useWorkbench();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const toggleFolder = (path: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  const renderNodes = (nodes: TreeNode[], depth = 0) =>
    nodes.map((node) => {
      const isOpen = !node.file && !collapsed.has(node.path);
      return (
        <li
          key={node.path}
          className={styles.treeNode}
          style={{ "--depth": depth } as CSSProperties}
        >
          <button
            type="button"
            aria-expanded={node.file ? undefined : isOpen}
            aria-current={(node.file && node.path === activeFile?.path) || undefined}
            data-status={node.file?.status}
            className={styles.row}
            onClick={() => (node.file ? openFile(node.path) : toggleFolder(node.path))}
          >
            {node.file ? (
              <FileIcon path={node.path} />
            ) : (
              // Sin flecha: el tema Icons también la oculta en VSCode.
              <FolderIcon name={node.name} open={isOpen} />
            )}
            <span className={styles.rowTitle}>{node.name}</span>
            {node.file?.status && <span className={styles.badge}>{node.file.status}</span>}
          </button>
          {isOpen && <ul>{renderNodes(node.children, depth + 1)}</ul>}
        </li>
      );
    });

  return <ul>{renderNodes(buildTree(files))}</ul>;
}
