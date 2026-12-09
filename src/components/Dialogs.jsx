import { Suspense, lazy } from 'react';

// The dialogs load on first use, so they stay out of the first chunk.
const CreditsModal = lazy(() => import('./modals/CreditsModal.jsx'));
const HistoryModal = lazy(() => import('./modals/HistoryModal.jsx'));
const LeaveModal = lazy(() => import('./modals/LeaveModal.jsx'));
const RulesModal = lazy(() => import('./modals/RulesModal.jsx'));

function openDialog({ dialog, state, leaveOptions, inRoom, onClose, onConfirmLeave }) {
  if (dialog === 'rules') return <RulesModal onClose={onClose} />;
  if (dialog === 'credits') return <CreditsModal onClose={onClose} />;
  if (dialog === 'history' && state) return <HistoryModal state={state} onClose={onClose} />;
  if (dialog === 'leave' && state && state.phase !== 'finished') {
    return <LeaveModal inRoom={inRoom} {...leaveOptions} onConfirm={onConfirmLeave} onClose={onClose} />;
  }
  return null;
}

/**
 * Renders the open dialog, if any. `dialog` is 'rules' | 'history' | 'credits' | 'leave' | null;
 * history needs the race `state`.
 */
export default function Dialogs(props) {
  return <Suspense fallback={null}>{openDialog(props)}</Suspense>;
}
