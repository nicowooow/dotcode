import { IUseSvg } from "../../ux/use-svg";

export type IOptions = {
  label: string;
  href: string;
  title?: string;
  svg?: IUseSvg;
  /** Ids de comandos del desplegable; "-" dibuja un separador. */
  items?: string[];
};
