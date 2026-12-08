// Spanish copy for the guided phases: one title and one instruction per viewer mode.
import { MODES } from '../lib/turnMode.js';

const names = (players) => players.map((player) => player.name).join(', ');

// `context`: { active, pending, isJammed, slip }; `active` is the car whose turn it is and `slip` the
// spaces the slipstream gives in this race's mode.
export function phaseCopy(mode, context) {
  const { active, pending, isJammed, slip = 2 } = context;
  switch (mode) {
    case MODES.PLAN:
      return {
        title: 'Elige tu marcha y tus cartas',
        text: 'La marcha dice cuántas cartas juegas. Nadie ve tu jugada hasta que todos confirmen.'
          + (isJammed ? ' Mano bloqueada: juega todas las cartas jugables y completa con calor.' : ''),
      };
    case MODES.WAITING:
      return {
        title: 'Jugada guardada',
        text: 'Esperando a ' + (pending.length ? names(pending) : 'los demás') + '. Tu mano sigue en secreto.',
      };
    case MODES.REACT:
      return {
        title: 'Ya ves tu velocidad. Ahora decide',
        text: 'Enfría, impulsa o usa adrenalina en el orden que quieras. Después se revisa el rebufo y las curvas.',
      };
    case MODES.SLIP:
      return {
        title: 'Tienes un coche pegado o delante',
        text: 'El rebufo te adelanta ' + slip + ' casillas sin sumar velocidad, pero puede hacerte cruzar '
          + 'otra curva.',
      };
    case MODES.DISCARD:
      return {
        title: 'Descarta y termina tu turno',
        text: 'Marca las cartas de velocidad que no quieras. El calor y el estrés se quedan en tu mano. Luego robas hasta 7.',
      };
    case MODES.OUT:
      return {
        title: 'Ya cruzaste la meta',
        text: 'Los demás siguen corriendo. Puedes seguirlos en el tablero.',
      };
    default:
      return {
        title: active ? 'Turno de ' + active.name : 'Se resuelve la ronda',
        text: 'Mira su jugada en el tablero. Tu mano solo se ve en tu dispositivo.',
      };
  }
}
