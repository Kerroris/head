import { useCallback, useState } from 'react';

// Selected hand indexes. `limit` caps the selection (the gear while planning); toggling a chosen
// card always removes it.
export default function useCardSelection() {
  const [selected, setSelected] = useState([]);

  const toggle = useCallback((index, limit = Infinity) => {
    setSelected((current) => {
      if (current.includes(index)) return current.filter((item) => item !== index);
      return current.length < limit ? [...current, index] : current;
    });
  }, []);

  const clear = useCallback(() => setSelected([]), []);

  return { selected, toggle, clear };
}
