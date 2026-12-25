import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import styles from "../../assets/css/database.module.css";
import viewStyles from "../../assets/css/views.module.css";
import type { IDbColumn, IDbResult } from "../../feature/database/database";
import { cellText, type IDbEdit, type IDbView } from "../../feature/database/database-sql";

interface ResultGridProps {
  result: IDbResult;
  columns?: IDbColumn[];
  /** Orden que ya trae del servidor. Sin `onSort` se ordena lo cargado, aquí. */
  order?: IDbView["order"];
  onSort?: (order: IDbView["order"]) => void;
  edits?: IDbEdit[];
  /** Falta si no se puede cambiar. */
  onEdit?: (edits: IDbEdit[]) => void;
  /** Enseña debajo el valor entero de la celda elegida. */
  showsValue: boolean;
}

interface Row {
  /** Posición en el resultado o id de la fila nueva. */
  key: number | string;
  values: unknown[];
  edit?: IDbEdit;
}

const NO_EDITS: IDbEdit[] = [];

/** Los vacíos, al final; los números, por su valor. */
function compare(a: unknown, b: unknown): number {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  if (typeof a === "number" && typeof b === "number") return a - b;
  return cellText(a).localeCompare(cellText(b), "es", { numeric: true });
}

/** Valor entero, con el JSON en varias líneas. */
function prettyValue(value: unknown): string {
  if (typeof value === "object" && value !== null) return JSON.stringify(value, null, 2);
  const text = cellText(value);
  if (!/^\s*[[{]/.test(text)) return text;
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Resultado en una tabla: se recorre con las flechas y Enter cambia la celda. */
export function ResultGrid(props: ResultGridProps) {
  const { result, columns = [], order = null, onSort, edits = NO_EDITS, onEdit, showsValue } =
    props;
  const [localOrder, setLocalOrder] = useState<IDbView["order"]>(null);
  const [selected, setSelected] = useState<{ row: number; column: number } | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const shownOrder = onSort ? order : localOrder;

  const rows = useMemo<Row[]>(() => {
    const own = result.rows.map((values, index): Row => {
      const edit = edits.find((item) => item.kind !== "insert" && item.row === index);
      const changed = values.map((value, i) =>
        edit && result.columns[i] in edit.values ? edit.values[result.columns[i]] : value,
      );
      return { key: index, values: changed, edit };
    });
    if (!onSort && localOrder) {
      const index = result.columns.indexOf(localOrder.column);
      own.sort((a, b) => compare(a.values[index], b.values[index]));
      if (localOrder.isDescending) own.reverse();
    }
    const added = edits
      .filter((edit) => edit.kind === "insert")
      .map((edit): Row => ({
        key: edit.id,
        values: result.columns.map((column) => edit.values[column]),
        edit,
      }));
    return [...own, ...added];
  }, [result, edits, localOrder, onSort]);

  const cell = selected && rows[selected.row];
  const column = selected ? result.columns[selected.column] : "";
  const value = cell?.values[selected!.column];

  /** Cambia la celda elegida; si vuelve a su valor, deja de estar pendiente. */
  const change = (next: string | null) => {
    if (!cell || !onEdit) return;
    const { edit, key } = cell;
    const values = { ...edit?.values, [column]: next };
    if (typeof key === "number") {
      const original = result.rows[key][selected!.column];
      if (next === null ? original === null : original !== null && cellText(original) === next) {
        delete values[column];
      }
    }
    const others = edits.filter((item) => item !== edit);
    const isUseless = !Object.keys(values).length && edit?.kind !== "insert";
    if (isUseless) onEdit(others);
    else if (edit) onEdit(edits.map((item) => (item === edit ? { ...edit, values } : item)));
    else onEdit([...edits, { id: crypto.randomUUID(), kind: "update", row: Number(key), values }]);
  };

  /** Marca o desmarca la fila para borrarla; una nueva se quita sin más. */
  const toggleDelete = ({ key, edit }: Row) => {
    const others = edits.filter((item) => item !== edit);
    if (typeof key === "string" || edit?.kind === "delete") onEdit!(others);
    else onEdit!([...others, { id: crypto.randomUUID(), kind: "delete", row: key, values: {} }]);
  };

  const canChange = onEdit && cell && cell.edit?.kind !== "delete";
  const select = (row: number, next: number) => {
    const position = {
      row: Math.min(Math.max(row, 0), rows.length - 1),
      column: Math.min(Math.max(next, 0), result.columns.length - 1),
    };
    setSelected(position);
    setIsEditing(false);
    gridRef.current?.focus({ preventScroll: true });
    // Tras pintar, para que se vea la elegida.
    requestAnimationFrame(() =>
      gridRef.current
        ?.querySelector("[aria-selected=true]")
        ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
    );
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (isEditing || event.ctrlKey || event.metaKey || event.altKey) return;
    const { row, column: from } = selected ?? { row: 0, column: 0 };
    const steps: Record<string, [number, number]> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      PageUp: [-15, 0],
      PageDown: [15, 0],
    };
    if (event.key in steps && rows.length) {
      event.preventDefault();
      const [down, right] = steps[event.key];
      select(selected ? row + down : 0, selected ? from + right : 0);
    } else if ((event.key === "Enter" || event.key === "F2") && canChange) {
      event.preventDefault();
      setIsEditing(true);
    }
  };

  const sort = (name: string) => {
    const isSame = shownOrder?.column === name;
    // Ascendente, descendente y otra vez como venía.
    const next =
      isSame && shownOrder.isDescending ? null : { column: name, isDescending: isSame };
    setSelected(null);
    if (onSort) onSort(next);
    else setLocalOrder(next);
  };

  return (
    <>
      <div
        ref={gridRef}
        role="grid"
        tabIndex={0}
        aria-label="Resultado"
        className={styles.result}
        onKeyDown={onKeyDown}
      >
        <table>
          <thead>
            <tr>
              <th className={styles.rowNumber} />
              {result.columns.map((name, index) => {
                const info = columns.find((item) => item.name === name);
                const isSorted = shownOrder?.column === name;
                return (
                  <th
                    key={index}
                    aria-sort={
                      isSorted ? (shownOrder.isDescending ? "descending" : "ascending") : undefined
                    }
                  >
                    <button
                      type="button"
                      title={info ? `${info.type}. Ordenar` : "Ordenar"}
                      onClick={() => sort(name)}
                    >
                      {info?.isKey && <b>clave </b>}
                      {name}
                      {isSorted && (shownOrder.isDescending ? " ↓" : " ↑")}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.key} data-edit={row.edit?.kind}>
                <td className={styles.rowNumber}>
                  {onEdit ? (
                    <button
                      type="button"
                      title={row.edit?.kind === "delete" ? "No borrar" : "Borrar la fila"}
                      aria-label={`${row.edit?.kind === "delete" ? "No borrar" : "Borrar"} la fila ${index + 1}`}
                      onClick={() => toggleDelete(row)}
                    >
                      <span>{index + 1}</span>
                    </button>
                  ) : (
                    index + 1
                  )}
                </td>
                {row.values.map((item, position) => {
                  const isSelected = selected?.row === index && selected.column === position;
                  const isDefault = item === undefined;
                  return (
                    <td
                      key={position}
                      aria-selected={isSelected}
                      title={isDefault ? undefined : cellText(item)}
                      data-null={item === null || isDefault || undefined}
                      data-changed={
                        (row.edit && result.columns[position] in row.edit.values) || undefined
                      }
                      onClick={() => !(isSelected && isEditing) && select(index, position)}
                      onDoubleClick={() =>
                        onEdit && row.edit?.kind !== "delete" && setIsEditing(true)
                      }
                    >
                      {isSelected && isEditing ? (
                        <CellInput
                          initial={item === null || isDefault ? "" : cellText(item)}
                          onDone={(next) => {
                            setIsEditing(false);
                            if (next !== null) change(next);
                            gridRef.current?.focus({ preventScroll: true });
                          }}
                        />
                      ) : isDefault ? (
                        "por defecto"
                      ) : (
                        cellText(item)
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className={viewStyles.emptyNote}>Sin filas.</p>}
      </div>
      {showsValue && cell && (
        <div className={styles.value}>
          <div className={styles.bar}>
            <b>{column}</b>
            <span className={viewStyles.note}>
              {columns.find((item) => item.name === column)?.type}
            </span>
            <button
              type="button"
              className={styles.small}
              onClick={() => void navigator.clipboard.writeText(prettyValue(value))}
            >
              Copiar
            </button>
            {canChange && (
              <button type="button" className={styles.small} onClick={() => change(null)}>
                Poner NULL
              </button>
            )}
          </div>
          <pre>{value === undefined ? "Lo pondrá la base de datos." : prettyValue(value)}</pre>
        </div>
      )}
    </>
  );
}

/** Enter o salir de la celda guardan; Escape la deja como estaba. */
function CellInput({
  initial,
  onDone,
}: {
  initial: string;
  onDone: (value: string | null) => void;
}) {
  const isDone = useRef(false);
  const finish = (value: string | null) => {
    if (isDone.current) return;
    isDone.current = true;
    // Entrar y salir sin escribir no cambia nada: un NULL sigue siéndolo.
    onDone(value === initial ? null : value);
  };
  return (
    <input
      autoFocus
      defaultValue={initial}
      aria-label="Valor de la celda"
      onFocus={(event) => event.target.select()}
      onBlur={(event) => finish(event.target.value)}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Enter") finish(event.currentTarget.value);
        if (event.key === "Escape") finish(null);
      }}
    />
  );
}
