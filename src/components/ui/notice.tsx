import styles from "../../assets/css/notice.module.css";
import { showNotice, useWorkspace } from "../../feature/workspace/workspace-store";

/** Aviso de esta ventana, con lo que se puede hacer. */
export function Notice() {
  const { notice } = useWorkspace();
  if (!notice) return null;
  return (
    <div role="alert" className={styles.notice}>
      <p>{notice.text}</p>
      <div>
        {notice.actions?.map(({ label, run }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              showNotice(null);
              run();
            }}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={() => showNotice(null)}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
