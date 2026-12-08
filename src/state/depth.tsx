import { createContext, useContext } from 'react';
import type { Depth } from './inputsReducer';

/** Current depth (Einfach / Detail / Lernmodus); components use it to show badges and info icons only where §9.9 allows. */
export const DepthCtx = createContext<Depth>('einfach');
export const useDepth = (): Depth => useContext(DepthCtx);
