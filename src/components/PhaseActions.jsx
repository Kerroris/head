import Motor from '../lib/motor.js';
import { planForecast, slipForecast } from '../lib/forecast.js';
import { hasHeatInHand } from '../lib/race.js';
import { MODES } from '../lib/turnMode.js';

const SENDING = 'Enviando…';
const BUTTON = 'flex w-full items-center justify-center border-2 px-3 py-2 text-center font-display '
  + 'font-extrabold uppercase leading-tight tracking-wide transition-colors ';
const BUTTON_PRIMARY = 'min-h-12 border-rosso-bright bg-rosso text-lg text-ivory hover:bg-rosso-bright '
  + 'active:bg-rosso-deep disabled:border-rivet disabled:bg-gunmetal disabled:text-steel';
const BUTTON_GHOST = 'min-h-11 border-rivet bg-transparent text-ivory hover:border-brass hover:bg-gunmetal '
  + 'active:bg-oil disabled:text-steel disabled:opacity-80';

const hintTone = (isDisabled, isReady) => {
  if (isDisabled) return 'font-bold text-ivory';
  return isReady ? 'font-bold text-signal' : 'text-steel';
};

/**
 * Phase button: red when it is the main action, ghost otherwise. Underneath, a line (live only on the main
 * button, so a busy state is read once) says why it is disabled or, when it is not, what it will do (`isReady` paints that line green).
 */
function PhaseButton({ label, hint, disabledReason = '', primary = false, isReady = false, onClick }) {
  const isDisabled = Boolean(disabledReason);
  return (
    <div>
      <button
        type="button"
        disabled={isDisabled}
        onClick={onClick}
        className={BUTTON + (primary ? BUTTON_PRIMARY : BUTTON_GHOST)}
      >
        {label}
      </button>
      <p aria-live={primary ? 'polite' : undefined} className={'mt-0.5 text-xs ' + hintTone(isDisabled, isReady)}>
        {isDisabled ? disabledReason : hint}
      </p>
    </div>
  );
}

function forecastText(forecast, speed) {
  if (forecast.count === 0) return 'Elige cartas para ver la velocidad prevista.';
  if (forecast.isJammed) return 'Mano bloqueada: este turno no avanzas.';
  const jump = forecast.jumpCost > 0 ? ' · salto: 1 calor' : '';
  return 'Velocidad ' + speed + ' · curvas: ' + forecast.curveHeat + ' de calor' + jump;
}

function PlanActions({ state, me, gear, selected, busy, onPlan }) {
  const problem = Motor.validate(me, { gear, cards: selected });
  const forecast = planForecast(state, me, gear, selected);
  const speed = forecast.stressCount ? forecast.minSpeed + '–' + forecast.maxSpeed : forecast.maxSpeed;
  const plural = gear === 1 ? '' : 's';
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-bold text-ivory">
        Marcha {gear}: juegas {gear} carta{plural} ({selected.length}/{gear})
      </p>
      <p className="min-h-5 text-sm text-steel">{forecastText(forecast, speed)}</p>
      <PhaseButton
        primary
        isReady
        label={'Confirmar ' + gear + ' carta' + plural}
        hint="Listo para guardar tu jugada en secreto."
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
    <div className="space-y-2">
      <p className="text-sm font-bold text-ivory">Elige tus ajustes y termina la reacción.</p>
      <div className="grid grid-cols-2 gap-2 [&>:last-child:nth-child(odd)]:col-span-2">
        {reactButtons(me, turn).map((button) => (
          <PhaseButton
            key={button.type}
            label={button.label}
            hint={button.hint}
            disabledReason={busy ? SENDING : button.reason}
            onClick={() => onAction({ type: button.type })}
          />
        ))}
      </div>
      <PhaseButton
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
    <div className="space-y-2">
      <p className="text-sm font-bold text-ivory">¿Aprovechas el rebufo?</p>
      <PhaseButton
        primary
        label="Usar rebufo +2"
        hint={slipHint(state, me)}
        disabledReason={reason}
        onClick={() => onAction({ type: 'slip', use: true })}
      />
      <PhaseButton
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
    <div className="space-y-2">
      <p className="text-sm font-bold text-ivory">Marca las cartas de velocidad que quieras descartar.</p>
      <PhaseButton
        primary
        label="Descartar y terminar turno"
        hint={discardHint(count)}
        disabledReason={busy ? SENDING : ''}
        onClick={() => onAction({ type: 'discard', cards: selected })}
      />
    </div>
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
