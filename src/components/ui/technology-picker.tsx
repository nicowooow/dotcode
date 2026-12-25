import styles from "../../assets/css/dialog.module.css";
import { technologies } from "../../assets/data/technologies";
import { FileIcon } from "./file-icon";

interface TechnologyPickerProps {
  value: string[];
  onChange: (value: string[]) => void;
}

/** Casillas con todas las tecnologías, por grupos. */
export function TechnologyPicker({ value, onChange }: TechnologyPickerProps) {
  const groups = [...new Set(technologies.map((item) => item.group))];
  return groups.map((group) => (
    <fieldset key={group} className={styles.technologies}>
      <legend>{group}</legend>
      {technologies
        .filter((item) => item.group === group)
        .map(({ id, label, icon }) => (
          <label key={id}>
            <input
              type="checkbox"
              checked={value.includes(id)}
              onChange={(event) =>
                onChange(
                  event.target.checked ? [...value, id] : value.filter((item) => item !== id),
                )
              }
            />
            <FileIcon path={icon} />
            {label}
          </label>
        ))}
    </fieldset>
  ));
}
