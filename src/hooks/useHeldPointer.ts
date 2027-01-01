import type { RefObject } from 'react';
import type { View } from 'react-native';

/** Phones keep a touch with the list it began in; see useHeldPointer.web.ts. */
export function useHeldPointer(_view: RefObject<View | null>, _dragging: boolean) {}
