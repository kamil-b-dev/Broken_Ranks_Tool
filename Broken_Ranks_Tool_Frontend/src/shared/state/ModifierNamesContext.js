import { createContext, useContext } from "react";

// The naming preference is shared by the builder, library and optimizer.
export const ModifierNamesContext = createContext(null);
export const useModifierNames = () => useContext(ModifierNamesContext);
