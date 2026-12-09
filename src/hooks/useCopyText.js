import { useCallback, useEffect, useState } from 'react';

const RESET_MS = 2500;

// execCommand is deprecated but it is the only option where the Clipboard API is missing.
function copyWithSelection(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (error) {
    console.warn('kill-engine: selection copy failed', error);
  }
  area.remove();
  return copied;
}

async function writeClipboard(text) {
  if (!navigator.clipboard || !navigator.clipboard.writeText) return copyWithSelection(text);
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    console.warn('kill-engine: clipboard API refused', error);
    return copyWithSelection(text);
  }
}

// Returns { status, copy }. status: 'idle' | 'copied' | 'manual' (nothing worked: show the text).
export default function useCopyText() {
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    if (status !== 'copied') return undefined;
    const timer = window.setTimeout(() => setStatus('idle'), RESET_MS);
    return () => window.clearTimeout(timer);
  }, [status]);

  const copy = useCallback(async (text) => {
    setStatus((await writeClipboard(text)) ? 'copied' : 'manual');
  }, []);

  return { status, copy };
}
