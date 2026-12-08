import Modal from '../Modal.jsx';

/** Asks before leaving a race, because the seat or the saved game cannot be recovered. */
export default function LeaveModal({ inRoom, busy, lastHuman, lanHosting, onConfirm, onClose }) {
  return (
    <Modal title="¿Salir de la carrera?" onClose={onClose}>
      <p className="text-sm text-ivory/90">
        {!inRoom && 'Se borrará la carrera guardada en este dispositivo.'}
        {inRoom && lastHuman && 'Eres el último piloto humano. Al salir, la sala quedará cerrada.'}
        {inRoom && !lastHuman && 'La IA tomará el control de tu coche y la carrera seguirá para los demás.'}
        {lanHosting && !lastHuman && ' Deja abierta esta pestaña para mantener la sala de red local. Si la cierras, se cerrará la sala.'}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={onConfirm} disabled={busy} className="btn btn-primary">Salir</button>
        <button type="button" onClick={onClose} className="btn btn-ghost">Seguir en la carrera</button>
      </div>
    </Modal>
  );
}
