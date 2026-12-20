import { createContext, useContext } from "react";

type IStyleContextType = {};
type IStyleProviderProps = {
  children: React.ReactNode;
};
const StyleContext = createContext<IStyleContextType | undefined>(undefined);

export function StyleProvider({ children }: IStyleProviderProps) {
  // aqui en value sacamos lo que queremos que sea accesible desde el contexto, por ejemplo, si queremos pasar un color de fondo, podemos hacer algo como esto:
  return <StyleContext.Provider value={{}}>{children}</StyleContext.Provider>;
}

export function useStyle() {
  const context = useContext(StyleContext);
  if (!context) {
    throw new Error("useStyleContext must be used within a StyleProvider");
  }
  return context;
}
