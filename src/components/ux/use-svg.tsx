export interface IUseSvg {
  icon: string;
  titleSvg: string;
  pathSpray?: string | "/icons.svg";
  className?: string;
}

function UseSvg({
  icon,
  titleSvg,
  pathSpray = "/svg/icons.svg",
  className = "size-8 ",
}: IUseSvg) {
  return (
    <svg className={`${icon}-icon shrink-0 ${className}`}>
      <title>{`${titleSvg}`}</title>
      <use href={`${pathSpray}#icon-${icon}`} />
    </svg>
  );
}

export default UseSvg;
