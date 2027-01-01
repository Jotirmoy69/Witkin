/** True for anything drawn inside a dark surface, so primitives can flip their colours. */

import { createContext, useContext } from 'react';

export const OnDarkContext = createContext(false);
export const useOnDark = () => useContext(OnDarkContext);
