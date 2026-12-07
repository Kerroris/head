import CreditsModal from './modals/CreditsModal.jsx';
import HistoryModal from './modals/HistoryModal.jsx';
import LeaveModal from './modals/LeaveModal.jsx';
import RulesModal from './modals/RulesModal.jsx';

/**
 * Renders the open dialog, if any. `dialog` is 'rules' | 'history' | 'credits' | 'leave' | null;
 * history needs the race `state`.
 */
export default function Dialogs({ dialog, state, isOnline, onClose, onConfirmLeave }) {
  if (dialog === 'rules') return <RulesModal onClose={onClose} />;
  if (dialog === 'credits') return <CreditsModal onClose={onClose} />;
  if (dialog === 'history' && state) return <HistoryModal state={state} onClose={onClose} />;
  if (dialog === 'leave') {
    return <LeaveModal isOnline={isOnline} onConfirm={onConfirmLeave} onClose={onClose} />;
  }
  return null;
}
