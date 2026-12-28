import { createContext, useContext } from "react";

/** Reset: the screen as it first opens. Given by ResetPage around each screen. */
export const ResetContext = createContext(() => {});
export const useResetPage = () => useContext(ResetContext);
