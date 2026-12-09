import { useLayoutEffect, useState } from 'react';

/**
 * Natural height of a scrolling box: what it would take with no maxHeight. `node` must hold its
 * content in one child (the padding lives there); a ResizeObserver on that child follows text and
 * width changes. The clipped height is never read, so placing the box cannot feed back into its own
 * measure. Pass the node from a callback ref (`ref={setNode}`); 0 until measured.
 */
export default function useNaturalHeight(node) {
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    const content = node?.firstElementChild;
    if (!content) return undefined;
    // Borders of the box itself: offsetHeight minus clientHeight (it never scrolls sideways).
    const measure = () => setHeight(content.offsetHeight + node.offsetHeight - node.clientHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [node]);

  return height;
}
