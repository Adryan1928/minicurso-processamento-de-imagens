import { createContext, useContext, useState } from "react";

type Mode = "view" | "editing" | "selectImage";
export type Tool = "view" | "createPolygon" | "draw" | "delete";

interface DrawContextType {
  mode: Mode;
  setMode: (mode: Mode) => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
}

const drawContext = createContext<DrawContextType>({
  mode: "view",
  setMode: () => {},
  tool: "view",
  setTool: () => {},
});

export function DrawContextProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("selectImage");
  const [tool, setTool] = useState<Tool>("view");

  return (
    <drawContext.Provider
      value={{
        mode,
        setMode,
        tool,
        setTool,
      }}
    >
      {children}
    </drawContext.Provider>
  );
}

export const useDrawContext = () => useContext(drawContext);
