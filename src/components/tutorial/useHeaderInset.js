import { useLayoutEffect, useState } from 'react';

/**
 * Bottom edge of the app header in viewport pixels while `isActive`, 0 otherwise: the band the coach
 * leaves free so «Salir» stays reachable. Follows the header's size and window resizes.
 */
export default function useHeaderInset(isActive) {
  const [inset, setInset] = useState(0);

  useLayoutEffect(() => {
    const header = isActive ? document.querySelector('[data-app-header]') : null;
    if (!header) return undefined;
    const measure = () => setInset(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      setInset(0);
    };
  }, [isActive]);

  return inset;
}
