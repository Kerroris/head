import { Suspense, lazy } from 'react';

// The dialogs load on first use, so they stay out of the first chunk.
const CreditsModal = lazy(() => import('./modals/CreditsModal.jsx'));
const HistoryModal = lazy(() => import('./modals/HistoryModal.jsx'));
const LeaveModal = lazy(() => import('./modals/LeaveModal.jsx'));
const RulesModal = lazy(() => import('./modals/RulesModal.jsx'));

// Announced while a dialog chunk loads, so the click never seems to do nothing.
const LOADING = <span role="status" className="sr-only">Abriendo ventana…</span>;

function openDialog({ dialog, state, isOnline, onClose, onConfirmLeave }) {
  if (dialog === 'rules') return <RulesModal onClose={onClose} />;
  if (dialog === 'credits') return <CreditsModal onClose={onClose} />;
  if (dialog === 'history' && state) return <HistoryModal state={state} onClose={onClose} />;
  if (dialog === 'leave') {
    return <LeaveModal isOnline={isOnline} onConfirm={onConfirmLeave} onClose={onClose} />;
  }
  return null;
}

/**
 * Renders the open dialog, if any. `dialog` is 'rules' | 'history' | 'credits' | 'leave' | null;
 * history needs the race `state`.
 */
export default function Dialogs(props) {
  return <Suspense fallback={LOADING}>{openDialog(props)}</Suspense>;
}
