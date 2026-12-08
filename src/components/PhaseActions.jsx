import Motor from '../lib/motor.js';
import { planForecast, slipForecast } from '../lib/forecast.js';
import { hasHeatInHand } from '../lib/race.js';
import { MODES } from '../lib/turnMode.js';
import ActionButton from './ActionButton.jsx';

const SENDING = 'Enviando…';

function PlanActions({ state, me, gear, selected, busy, onPlan }) {
  const problem = Motor.validate(me, { gear, cards: selected });
  const forecast = planForecast(state, me, gear, selected);
  const speed = forecast.stressCount ? forecast.minSpeed + '–' + forecast.maxSpeed : forecast.maxSpeed;
  const plural = gear === 1 ? '' : 's';
  return (
    <div className="space-y-2">
      <p
        aria-live="polite"
        className={'text-sm font-bold ' + (problem ? 'text-racing-deep' : 'text-forest')}
      >
        {problem || 'Listo para guardar tu jugada en secreto.'}
      </p>
      {forecast.count > 0 && (
        <p className="text-sm font-medium">
          {forecast.isJammed
            ? 'Mano bloqueada: este turno no avanzas.'
            : 'Velocidad ' + speed + ' · curvas previstas: ' + forecast.curveHeat + ' de calor'}
          {forecast.jumpCost > 0 && ' · salto de marcha: 1 calor'}
        </p>
      )}
      <ActionButton
        primary
        label={'Confirmar ' + gear + ' carta' + plural}
        hint="Se envía en secreto"
        disabledReason={busy ? SENDING : problem}
        onClick={() => onPlan({ gear, cards: selected })}
      />
    </div>
  );
}

function boostReason(me, turn) {
  if (turn.boost) return 'Ya lo usaste este turno.';
  return me.engine < 1 ? 'El motor no tiene calor.' : '';
}

function reactButtons(me, turn) {
  const heatBlock = hasHeatInHand(me) ? '' : 'No tienes calor en la mano.';
  const buttons = [];
  if (me.gear <= 2) {
    buttons.push({
      type: 'coolGear',
      label: 'Enfriar por marcha',
      hint: 'Devuelve hasta ' + (me.gear === 1 ? 3 : 1) + ' calor de tu mano al motor.',
      reason: turn.gearCooled ? 'Ya lo usaste este turno.' : heatBlock,
    });
  }
  if (turn.eligible) {
    buttons.push({
      type: 'coolAdrenaline',
      label: 'Enfriar por adrenalina',
      hint: 'Devuelve 1 calor de tu mano al motor.',
      reason: turn.adrenalineCooled ? 'Ya lo usaste este turno.' : heatBlock,
    });
    buttons.push({
      type: 'adrenaline',
      label: 'Adrenalina +1',
      hint: 'Avanzas 1 casilla y sumas 1 de velocidad.',
      reason: turn.adrenalineUsed ? 'Ya la usaste este turno.' : '',
    });
  }
  buttons.push({
    type: 'boost',
    label: 'Impulso por 1 calor',
    hint: 'Pagas 1 calor y revelas una carta básica extra.',
    reason: boostReason(me, turn),
  });
  return buttons;
}

function ReactActions({ me, turn, busy, onAction }) {
  return (
    <div className="space-y-3">
      {reactButtons(me, turn).map((button) => (
        <ActionButton
          key={button.type}
          label={button.label}
          hint={button.hint}
          disabledReason={busy ? SENDING : button.reason}
          onClick={() => onAction({ type: button.type })}
        />
      ))}
      <ActionButton
        primary
        label="Terminar reacción"
        hint="Sigue el rebufo y la revisión de curvas."
        disabledReason={busy ? SENDING : ''}
        onClick={() => onAction({ type: 'finishReact' })}
      />
    </div>
  );
}

// What the extra 2 casillas of the slipstream cost in curves, said in one sentence.
function slipHint(state, me) {
  const { extra, willSpin } = slipForecast(state, me);
  const advance = 'Avanzas 2 casillas sin sumar velocidad. ';
  if (extra <= 0) return advance + 'No cruzas curvas nuevas.';
  return advance + 'Curvas: ' + extra + ' de calor más' + (willSpin ? ' y habría trompo.' : '.');
}

function SlipActions({ state, me, busy, onAction }) {
  const reason = busy ? SENDING : '';
  return (
    <div className="space-y-3">
      <ActionButton
        primary
        label="Usar rebufo +2"
        hint={slipHint(state, me)}
        disabledReason={reason}
        onClick={() => onAction({ type: 'slip', use: true })}
      />
      <ActionButton
        label="No usar"
        hint="Te quedas donde estás."
        disabledReason={reason}
        onClick={() => onAction({ type: 'slip', use: false })}
      />
    </div>
  );
}

function discardHint(count) {
  if (!count) return 'No descartarás ninguna carta.';
  return 'Descartarás ' + count + ' carta' + (count === 1 ? '' : 's') + ' de velocidad.';
}

function DiscardActions({ selected, busy, onAction }) {
  const count = selected.length;
  return (
    <ActionButton
      primary
      label="Descartar y terminar turno"
      hint={discardHint(count)}
      disabledReason={busy ? SENDING : ''}
      onClick={() => onAction({ type: 'discard', cards: selected })}
    />
  );
}

/** The buttons that belong to the viewer's current mode, and only those. */
export default function PhaseActions({ mode, state, me, gear, selected, busy, onPlan, onAction }) {
  if (mode === MODES.PLAN) {
    return <PlanActions state={state} me={me} gear={gear} selected={selected} busy={busy} onPlan={onPlan} />;
  }
  if (mode === MODES.REACT) {
    return <ReactActions me={me} turn={state.turn} busy={busy} onAction={onAction} />;
  }
  if (mode === MODES.SLIP) return <SlipActions state={state} me={me} busy={busy} onAction={onAction} />;
  if (mode === MODES.DISCARD) return <DiscardActions selected={selected} busy={busy} onAction={onAction} />;
  return null;
}
