import { useEffect, useRef, useState } from "react";
import { Window } from "@tauri-apps/api/window";
import type { Webview } from "@tauri-apps/api/webview";
import tabBarStyles from "../../assets/css/tab-bar.module.css";
import { TabBar } from "./tab-bar";
import { FloatingTab } from "./floating-tab";
import type {
  GenericTabInitialTab,
  GenericTabItem,
  WebviewRect,
} from "./interfaces/generic-tab";
import {
  TOP_OFFSET,
  applyFloatBounds,
  applyGroupedBounds,
  clampRect,
  createTabWebview,
  getLogicalWindowSize,
  normalizeUrl,
  titleForUrl,
} from "./utils/generic-tab-utils";

export type { GenericTabInitialTab, GenericTabItem, WebviewRect };
export { createTabWebview, getLogicalWindowSize };

/**
 * Sistema de pestañas autónomo (fase 1: dentro de la ventana principal).
 * Tipos en ./interfaces, utilidades Tauri en ./utils y piezas visuales
 * en ./tab-bar y ./floating-tab; aquí solo vive el estado y las acciones:
 * crear/cerrar/cambiar, agrupar/soltar, visibilidad y seguimiento del resize.
 * El contenido de cada pestaña se decide con initialTabs o desde la tira.
 */
export function GenericTab({
  initialTabs,
}: {
  initialTabs?: GenericTabInitialTab[];
}) {
  const [tabs, setTabs] = useState<GenericTabItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [winSize, setWinSize] = useState({ width: 800, height: 800 });
  const [error, setError] = useState<string | null>(null);

  const instancesRef = useRef(new Map<string, Webview>());
  const tabsRef = useRef<GenericTabItem[]>([]);
  const counterRef = useRef(0);
  const initialCreatedRef = useRef(false);

  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  /** En grouped se ve la pestaña activa; si hay flotantes, las grouped se ocultan. */
  const applyVisibility = (
    currentTabs: GenericTabItem[],
    currentActiveId: string | null,
  ) => {
    const hasFloating = currentTabs.some((tab) => tab.mode === "floating");
    for (const tab of currentTabs) {
      const webview = instancesRef.current.get(tab.id);
      if (!webview) continue;
      const visible =
        tab.mode === "floating" || (!hasFloating && tab.id === currentActiveId);
      if (visible) {
        void webview.show().catch(() => {});
      } else {
        void webview.hide().catch(() => {});
      }
    }
  };

  const createTab = async (rawUrl: string, titleOverride?: string) => {
    const url = normalizeUrl(rawUrl);
    counterRef.current += 1;
    const id = `tab-${counterRef.current}-${Date.now().toString(36)}`;
    try {
      const webview = await createTabWebview(id, url, TOP_OFFSET);
      instancesRef.current.set(id, webview);
      const tab: GenericTabItem = {
        id,
        title: titleOverride ?? titleForUrl(url),
        url,
        mode: "grouped",
      };
      const nextTabs = [...tabsRef.current, tab];
      tabsRef.current = nextTabs;
      setTabs(nextTabs);
      setActiveId(id);
      setError(null);
      applyGroupedBounds(webview, winSize, TOP_OFFSET);
      applyVisibility(nextTabs, id);
      if (!nextTabs.some((t) => t.mode === "floating")) {
        void webview.setFocus().catch(() => {});
      }
    } catch (caught) {
      setError(
        `No se pudo crear la pestaña: ${caught instanceof Error ? caught.message : String(caught)}`,
      );
    }
  };

  // Pestañas iniciales (contenido que se le pasa desde fuera), solo una vez.
  useEffect(() => {
    if (initialCreatedRef.current || !initialTabs?.length) return;
    initialCreatedRef.current = true;
    for (const tab of initialTabs) {
      void createTab(tab.url, tab.title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTabs]);

  const selectTab = (id: string) => {
    setActiveId(id);
    const webview = instancesRef.current.get(id);
    if (webview) {
      applyGroupedBounds(webview, winSize, TOP_OFFSET);
      void webview.setFocus().catch(() => {});
    }
    applyVisibility(tabsRef.current, id);
  };

  const detachTab = (id: string) => {
    const w = Math.min(560, Math.max(280, winSize.width - 32));
    const h = Math.min(380, Math.max(200, winSize.height - TOP_OFFSET - 32));
    const rect = clampRect(
      { x: Math.max(0, (winSize.width - w) / 2), y: TOP_OFFSET + 24, w, h },
      winSize,
      TOP_OFFSET,
    );
    const nextTabs = tabsRef.current.map((tab) =>
      tab.id === id ? { ...tab, mode: "floating" as const, rect } : tab,
    );
    tabsRef.current = nextTabs;
    setTabs(nextTabs);
    const webview = instancesRef.current.get(id);
    if (webview) applyFloatBounds(webview, rect);
    applyVisibility(nextTabs, activeId);
  };

  const reattachTab = (id: string) => {
    const nextTabs = tabsRef.current.map((tab) =>
      tab.id === id ? { ...tab, mode: "grouped" as const, rect: undefined } : tab,
    );
    tabsRef.current = nextTabs;
    setTabs(nextTabs);
    setActiveId(id);
    const webview = instancesRef.current.get(id);
    if (webview) {
      applyGroupedBounds(webview, winSize, TOP_OFFSET);
      void webview.setFocus().catch(() => {});
    }
    applyVisibility(nextTabs, id);
  };

  const closeTab = (id: string) => {
    const webview = instancesRef.current.get(id);
    instancesRef.current.delete(id);
    if (webview) void webview.close().catch(() => {});

    const nextTabs = tabsRef.current.filter((tab) => tab.id !== id);
    tabsRef.current = nextTabs;
    setTabs(nextTabs);

    let nextActive = activeId;
    if (activeId === id) {
      const grouped = nextTabs.filter((tab) => tab.mode === "grouped");
      nextActive = grouped[grouped.length - 1]?.id ?? null;
      setActiveId(nextActive);
      const nextWebview = nextActive
        ? instancesRef.current.get(nextActive)
        : undefined;
      if (nextWebview) applyGroupedBounds(nextWebview, winSize, TOP_OFFSET);
    }
    applyVisibility(nextTabs, nextActive);
  };

  const handleRectChange = (id: string, rect: WebviewRect) => {
    const clamped = clampRect(rect, winSize, TOP_OFFSET);
    const nextTabs = tabsRef.current.map((tab) =>
      tab.id === id ? { ...tab, rect: clamped } : tab,
    );
    tabsRef.current = nextTabs;
    setTabs(nextTabs);
    const webview = instancesRef.current.get(id);
    if (webview) applyFloatBounds(webview, clamped);
  };

  // Tamaño inicial + seguir los resize de la ventana (solo dentro de Tauri).
  useEffect(() => {
    let cancelled = false;
    let unlisten: (() => void) | undefined;
    const appWindow = Window.getCurrent();

    void (async () => {
      try {
        const size = await getLogicalWindowSize();
        if (!cancelled) setWinSize(size);
        // Si ya hubiera pestañas (p. ej. initialTabs), recolocarlas al tamaño real.
        for (const tab of tabsRef.current) {
          const webview = instancesRef.current.get(tab.id);
          if (!webview) continue;
          if (tab.mode === "grouped") applyGroupedBounds(webview, size, TOP_OFFSET);
          else if (tab.rect)
            applyFloatBounds(webview, clampRect(tab.rect, size, TOP_OFFSET));
        }
        const off = await appWindow.onResized(async ({ payload }) => {
          const scale = await appWindow.scaleFactor().catch(() => 1);
          const logical = payload.toLogical(scale);
          const nextSize = { width: logical.width, height: logical.height };
          setWinSize(nextSize);

          let changed = false;
          const nextTabs = tabsRef.current.map((tab) => {
            const webview = instancesRef.current.get(tab.id);
            if (!webview) return tab;
            if (tab.mode === "grouped") {
              applyGroupedBounds(webview, nextSize, TOP_OFFSET);
              return tab;
            }
            if (!tab.rect) return tab;
            const clamped = clampRect(tab.rect, nextSize, TOP_OFFSET);
            changed ||=
              clamped.x !== tab.rect.x ||
              clamped.y !== tab.rect.y ||
              clamped.w !== tab.rect.w ||
              clamped.h !== tab.rect.h;
            applyFloatBounds(webview, clamped);
            return { ...tab, rect: clamped };
          });
          if (changed) {
            tabsRef.current = nextTabs;
            setTabs(nextTabs);
          }
        });
        if (cancelled) off();
        else unlisten = off;
      } catch {
        /* fuera de Tauri no hay ventana que seguir */
      }
    })();

    return () => {
      cancelled = true;
      unlisten?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <TabBar
        tabs={tabs}
        activeId={activeId}
        error={error}
        onSelect={selectTab}
        onClose={closeTab}
        onDetach={detachTab}
        onNewTab={(url) => void createTab(url)}
        onDismissError={() => setError(null)}
      />
      <main
        className="relative w-full"
        style={{ height: `calc(100dvh - ${TOP_OFFSET}px)` }}
      >
        {tabs.length === 0 && (
          <div className={tabBarStyles.emptyState}>
            Sin pestañas. Abre una con «+ Abrir» para crearla; con ⧉ la
            sueltas dentro de la ventana y la mueves por su cabecera.
          </div>
        )}
        {tabs
          .filter((tab) => tab.mode === "floating" && tab.rect)
          .map((tab) => (
            <FloatingTab
              key={tab.id}
              title={tab.title}
              rect={tab.rect as WebviewRect}
              topOffset={TOP_OFFSET}
              onRectChange={(rect) => handleRectChange(tab.id, rect)}
              onReattach={() => reattachTab(tab.id)}
              onClose={() => closeTab(tab.id)}
            />
          ))}
      </main>
    </>
  );
}
