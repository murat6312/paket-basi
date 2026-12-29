import { type ComponentRef, type RefObject, useLayoutEffect, useRef } from 'react';
import type { Text } from 'react-native';

/** The same as in ./fit: shrinks a figure that does not fit in its place, after every drawing and once the typeface is there. */
export function useFit(on: boolean | undefined, size: number): RefObject<ComponentRef<typeof Text> | null> | undefined {
  const ref = useRef<ComponentRef<typeof Text>>(null);
  useLayoutEffect(() => {
    if (!on) return;
    const fit = () => {
      const box = ref.current as unknown as HTMLElement | null;
      if (!box) return;
      box.style.fontSize = `${size}px`;
      if (box.scrollWidth > box.clientWidth) box.style.fontSize = `${Math.floor((size * box.clientWidth) / box.scrollWidth)}px`;
    };
    fit();
    if (document.fonts.status !== 'loaded') document.fonts.ready.then(fit);
  });
  return on ? ref : undefined;
}
