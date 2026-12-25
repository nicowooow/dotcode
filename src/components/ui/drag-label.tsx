import styles from "../../assets/css/parts.module.css";

/** Nombre de la parte arrastrada, junto al cursor. */
export function DragLabel({ title, x, y }: { title: string; x: number; y: number }) {
  return (
    <div
      aria-hidden
      className={styles.dragLabel}
      style={{ transform: `translate(${x + 14}px, ${y + 14}px)` }}
    >
      {title}
    </div>
  );
}
