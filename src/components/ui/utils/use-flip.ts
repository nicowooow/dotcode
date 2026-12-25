import { useLayoutEffect, useRef } from "react";

/**
 * Desliza los elementos [data-part] de una lista cuando cambian de sitio,
 * en vez de dejarlos saltar. Compara su posición con la del render anterior.
 */
export function useFlip<T extends HTMLElement>() {
  const listRef = useRef<T>(null);
  const positions = useRef(new Map<string, { left: number; top: number }>());

  useLayoutEffect(() => {
    const previous = positions.current;
    const current: typeof previous = new Map();
    const isReduced =
      document.documentElement.dataset.animations === "off" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    const elements = listRef.current?.querySelectorAll<HTMLElement>("[data-part]");

    for (const element of elements ?? []) {
      const { offsetLeft: left, offsetTop: top } = element;
      const old = previous.get(element.dataset.part!);
      current.set(element.dataset.part!, { left, top });
      if (!old || isReduced || (old.left === left && old.top === top)) continue;
      element.animate(
        [
          { transform: `translate(${old.left - left}px, ${old.top - top}px)` },
          { transform: "none" },
        ],
        { duration: 140, easing: "ease-out" },
      );
    }
    positions.current = current;
  });

  return listRef;
}
