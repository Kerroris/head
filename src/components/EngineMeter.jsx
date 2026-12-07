import { Flame } from 'lucide-react';

const DOT = 'h-5 w-5 rounded-full border-2 border-ink ';

/**
 * Engine heat gauge: filled dots are heat still in the engine. The numbers repeat it so colour is
 * never the only signal. `handHeat` is the heat in hand that cooling can give back.
 */
export default function EngineMeter({ engine, total, handHeat }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="eyebrow text-ink-soft">Calor del motor</p>
        <p className="display flex items-center gap-1 text-3xl">
          <Flame aria-hidden="true" className="h-6 w-6 text-racing" />
          {engine}<span className="text-lg text-ink-soft">/{total}</span>
        </p>
        <p className="text-xs font-semibold text-ink-soft">En tu mano: {handHeat} de calor</p>
      </div>
      <ol aria-hidden="true" className="flex flex-wrap justify-end gap-1">
        {Array.from({ length: total }, (_, slot) => (
          <li
            key={slot}
            className={DOT + (slot < engine ? 'bg-racing' : 'bg-transparent')}
          />
        ))}
      </ol>
    </div>
  );
}
