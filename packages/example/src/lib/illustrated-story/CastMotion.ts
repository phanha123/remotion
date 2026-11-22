import {createContext} from 'react';

// Opt in per cut without changing the existing compositions that share the art.
export const CastMotion = createContext<'classic' | 'grounded'>('classic');
