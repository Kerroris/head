import Modal from '../Modal.jsx';

/** Asks before leaving a race, because the seat or the saved game cannot be recovered. */
export default function LeaveModal({ isOnline, onConfirm, onClose }) {
  return (
    <Modal title="¿Salir de la carrera?" onClose={onClose}>
      <p className="text-sm text-ivory/90">
        {isOnline
          ? 'Dejarás tu lugar en la sala. Para volver necesitarás el código y un lugar libre.'
          : 'Se borrará la carrera guardada en este dispositivo.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={onConfirm} className="btn btn-primary">Salir</button>
        <button type="button" onClick={onClose} className="btn btn-ghost">Seguir en la carrera</button>
      </div>
    </Modal>
  );
}
