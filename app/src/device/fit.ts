import type { ComponentRef, RefObject } from 'react';
import type { Text } from 'react-native';

/** The phones shrink a long figure to its place themselves (`adjustsFontSizeToFit`); a browser has to be helped. */
export const useFit = (_on: boolean | undefined, _size: number): RefObject<ComponentRef<typeof Text> | null> | undefined => undefined;
