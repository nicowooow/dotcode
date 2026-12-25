import { createContext, useContext } from "react";
import { IUseSvg } from "../../components/ux/use-svg";
type ITab = {
  name: string;
  forShort: string;
  path: string;
  file: string;
  extension: string;
  icon: IUseSvg;
};
type ITabContext = {
  tabs: ITab[];
  closeTab: () => void;
};

type ITabProviderProps = {
  children: React.ReactNode;
};
const TabContext = createContext<ITabContext | undefined>(undefined);

export function TabProvider({ children }: ITabProviderProps) {
  const tabs: ITab[] = [];
  function closeTab() {}
  return (
    <TabContext.Provider value={{ tabs, closeTab }}>
      {children}
    </TabContext.Provider>
  );
}

export function useTab() {
  const context = useContext(TabContext);
  if (!context)
    throw new Error("useTabContext must be used within a TabProvider");
  return context;
}
