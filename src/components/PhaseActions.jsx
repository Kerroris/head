import Motor from '../lib/motor.js';
import { planForecast, slipForecast, turnCurveHeat } from '../lib/forecast.js';
import { slipGain } from '../lib/gameModes.js';
import { hasHeatInHand } from '../lib/race.js';
import { MODES } from '../lib/turnMode.js';
import { actionAnchor, permits } from '../tutorial/controls.js';
import ActionButton from './ActionButton.jsx';

const SENDING = 'Enviando…';

function forecastText(forecast, speed) {
  if (forecast.count === 0) return 'Velocidad prevista: —';
  if (forecast.isJammed) return 'Mano bloqueada: este turno no avanzas.';
  const jump = forecast.jumpCost > 0 ? ' · salto: 1 calor' : '';
  return 'Velocidad ' + speed + ' · curvas: ' + forecast.curveHeat + ' de calor' + jump;
}

function PlanActions({ state, me, gear, selected, busy, onPlan, control, previewAnchor, hidePreview }) {
  const problem = Motor.validate(me, { gear, cards: selected });
  const forecast = hidePreview ? null : planForecast(state, me, gear, selected);
  const speed = forecast?.stressCount ? forecast.minSpeed + '–' + forecast.maxSpeed : forecast?.maxSpeed;
  const plural = gear === 1 ? '' : 's';
  return (
    <div className="space-y-0.5">
      <p className="text-sm font-bold text-ivory">
        Marcha {gear} · Cartas {selected.length}/{gear}
      </p>
      {forecast && <p data-tutorial={previewAnchor} className="text-xs leading-4 text-steel">{forecastText(forecast, speed)}</p>}
      <ActionButton
        {...control('confirm')}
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
  if (turn.boost) return 'Ya lo usaste.';
  return me.engine < 1 ? 'Sin calor en motor.' : '';
}

function reactButtons(me, turn) {
  const heatBlock = hasHeatInHand(me) ? '' : 'Sin calor en mano.';
  const buttons = [];
  if (me.gear <= 2) {
    buttons.push({
      type: 'coolGear',
      label: 'Enfriar marcha',
      hint: 'Hasta ' + (me.gear === 1 ? 3 : 1) + ' de calor.',
      reason: turn.gearCooled ? 'Ya lo usaste.' : heatBlock,
    });
  }
  if (turn.eligible) {
    buttons.push({
      type: 'coolAdrenaline',
      label: 'Enfriar adrenalina',
      hint: 'Quita 1 calor.',
      reason: turn.adrenalineCooled ? 'Ya lo usaste.' : heatBlock,
    });
    buttons.push({
      type: 'adrenaline',
      label: 'Adrenalina +1',
      hint: '+1 casilla y velocidad.',
      reason: turn.adrenalineUsed ? 'Ya la usaste.' : '',
    });
  }
  buttons.push({
    type: 'boost',
    label: 'Impulso · 1 calor',
    hint: 'Revela 1 carta básica.',
    reason: boostReason(me, turn),
  });
  return buttons;
}

function ReactActions({ state, me, busy, onAction, control, previewAnchor, hidePreview }) {
  const { turn } = state;
  const curves = turnCurveHeat(state, me);
  return (
    <div className="space-y-1">
      {!hidePreview && <p data-tutorial={previewAnchor} className={'text-sm font-bold ' + (curves.willSpin ? 'text-ember-glow' : 'text-ivory')}>
        Velocidad {turn.speed} · Curvas: {curves.heat} de calor{curves.willSpin ? ' · Habrá trompo' : ''}
      </p>}
      <div className="grid grid-cols-2 gap-1.5 [&>:last-child:nth-child(odd)]:col-span-2">
        {reactButtons(me, turn).map((button) => (
          <ActionButton
            key={button.type}
            {...control(actionAnchor(button))}
            compact
            label={button.label}
            hint={button.hint}
            disabledReason={busy ? SENDING : button.reason}
            onClick={() => onAction({ type: button.type })}
          />
        ))}
      </div>
      <ActionButton
        {...control('finish-react')}
        primary
        label="Terminar reacción"
        disabledReason={busy ? SENDING : ''}
        onClick={() => onAction({ type: 'finishReact' })}
      />
    </div>
  );
}

// What the extra spaces of the slipstream cost in curves, said in one sentence.
function slipHint(state, me) {
  const { extra, willSpin } = slipForecast(state, me);
  const advance = 'Avanzas ' + slipGain(state) + ' casillas sin sumar velocidad. ';
  if (extra <= 0) return advance + 'No cruzas curvas nuevas.';
  return advance + 'Curvas: ' + extra + ' de calor más' + (willSpin ? ' y habría trompo.' : '.');
}

function SlipActions({ state, me, busy, onAction, control, previewAnchor, hidePreview }) {
  const reason = busy ? SENDING : '';
  return (
    <div className="space-y-1">
      {!hidePreview && <p data-tutorial={previewAnchor} className="text-sm font-bold">Velocidad {state.turn.speed}</p>}
      <ActionButton
        {...control('slip-yes')}
        primary
        label={'Usar rebufo +' + slipGain(state)}
        hint={hidePreview ? undefined : slipHint(state, me)}
        disabledReason={reason}
        onClick={() => onAction({ type: 'slip', use: true })}
      />
      <ActionButton
        {...control('slip-no')}
        label="No usar"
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

function DiscardActions({ selected, busy, onAction, control }) {
  const count = selected.length;
  return (
    <div className="space-y-1">
      <ActionButton
        {...control('discard')}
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
export default function PhaseActions({ mode, state, me, gear, selected, busy, onPlan, onAction, tutorial, allowed, hidePreview }) {
  const control = (id) => ({ 'data-tutorial': tutorial ? id : undefined, disabled: !permits(allowed, id) });
  const preview = { previewAnchor: tutorial ? 'preview' : undefined, hidePreview };
  if (mode === MODES.PLAN) {
    return <PlanActions {...preview} control={control} state={state} me={me} gear={gear} selected={selected} busy={busy} onPlan={onPlan} />;
  }
  if (mode === MODES.REACT) {
    return <ReactActions {...preview} control={control} state={state} me={me} busy={busy} onAction={onAction} />;
  }
  if (mode === MODES.SLIP) return <SlipActions {...preview} control={control} state={state} me={me} busy={busy} onAction={onAction} />;
  if (mode === MODES.DISCARD) return <DiscardActions control={control} selected={selected} busy={busy} onAction={onAction} />;
  return null;
}
