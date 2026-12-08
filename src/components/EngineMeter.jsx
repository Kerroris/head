import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';

// Round gauge in a 120x120 box: a 270-degree sweep from the lower left (empty) to the lower right (full).
const CENTER = 60;
const SWEEP = 270;
const ARC_RADIUS = 40;
const NEEDLE = 36;
const TICKS = 9;
// At this much heat or less the engine is in danger: ember glow plus a sentence.
const DANGER_HEAT = 1;

const polar = (share, radius) => {
  const angle = ((share * SWEEP - SWEEP / 2) * Math.PI) / 180;
  return [CENTER + Math.sin(angle) * radius, CENTER - Math.cos(angle) * radius];
};

function arc(from, to) {
  if (to - from < 0.001) return '';
  const [x1, y1] = polar(from, ARC_RADIUS);
  const [x2, y2] = polar(to, ARC_RADIUS);
  const large = (to - from) * SWEEP > 180 ? 1 : 0;
  return 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'A' + ARC_RADIUS + ' ' + ARC_RADIUS + ' 0 ' + large
    + ' 1 ' + x2.toFixed(1) + ' ' + y2.toFixed(1);
}

function Dial({ share, isDanger }) {
  const needleColor = isDanger ? '#ffb347' : '#efe7d6';
  return (
    <svg
      viewBox="0 0 120 120"
      aria-hidden="true"
      className={'h-auto w-24 shrink-0 ' + (isDanger ? 'drop-shadow-[0_0_8px_var(--color-ember)]' : '')}
    >
      <circle cx={CENTER} cy={CENTER} r="57" fill="#0d0c0b" stroke="#c99a3e" strokeWidth="5" />
      <circle cx={CENTER} cy={CENTER} r="52" fill="none" stroke="#e8c27a" strokeWidth="1" opacity="0.5" />
      <path d={arc(0, 1)} stroke="#3a3d44" strokeWidth="7" fill="none" />
      <path d={arc(0, share)} stroke={isDanger ? '#ff7a1a' : '#c99a3e'} strokeWidth="7" fill="none" />
      {Array.from({ length: TICKS }, (_, tick) => {
        const [x1, y1] = polar(tick / (TICKS - 1), ARC_RADIUS + 8);
        const [x2, y2] = polar(tick / (TICKS - 1), ARC_RADIUS + 13);
        return <line key={tick} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#9aa0a8" strokeWidth="1.5" />;
      })}
      <g transform={'translate(' + CENTER + ' ' + CENTER + ')'}>
        <motion.path
          d={'M-3 6L0 -' + NEEDLE + 'L3 6Z'}
          fill={needleColor}
          stroke="#0d0c0b"
          strokeWidth="1"
          strokeLinejoin="round"
          style={{ originX: 0.5, originY: 0.857 }}
          initial={false}
          animate={{ rotate: -SWEEP / 2 + share * SWEEP }}
          transition={{ type: 'spring', stiffness: 120, damping: 11, mass: 0.8 }}
        />
        <circle r="6" fill="#c99a3e" stroke="#0d0c0b" strokeWidth="2" />
      </g>
    </svg>
  );
}

function dangerText(engine) {
  if (engine <= 0) return 'Sin calor en el motor: no puedes pagar curvas ni saltos de marcha.';
  return 'Queda ' + engine + ' de calor: cuida las curvas.';
}

/**
 * Engine heat gauge: a brass-rimmed round dial plus a row of pips. The numbers repeat it so colour is
 * never the only signal; at 0 or 1 heat the whole meter glows ember and a sentence says so. `handHeat`
 * is the heat in hand that cooling can give back and `handStress` the stress cards waiting in hand.
 */
export default function EngineMeter({ engine, total, handHeat, handStress = 0 }) {
  const share = total ? Math.min(1, Math.max(0, engine / total)) : 0;
  const isDanger = engine <= DANGER_HEAT;
  return (
    <div className={'space-y-2 border p-2 ' + (isDanger ? 'border-ember bg-oil shadow-[0_0_14px_rgb(255_122_26/0.35)]' : 'border-rivet bg-oil')}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow text-steel">Calor del motor</p>
          <p className={'display flex items-center gap-1 text-4xl ' + (isDanger ? 'text-ember-glow' : 'text-ivory')}>
            <span className={isDanger ? 'heat-shimmer inline-flex' : 'inline-flex'}>
              <Flame aria-hidden="true" className={'h-7 w-7 ' + (isDanger ? 'text-ember' : 'text-brass')} />
            </span>
            {engine}<span className="text-xl text-steel">/{total}</span>
          </p>
          <p className="text-xs text-steel">En tu mano: {handHeat} de calor</p>
          <p className="mt-1 inline-block border border-stress px-1.5 py-0.5 text-xs font-bold text-stress">
            Estrés en tu mano: {handStress}
          </p>
        </div>
        <Dial share={share} isDanger={isDanger} />
      </div>
      {isDanger && <p className="text-sm font-bold text-ember-glow">{dangerText(engine)}</p>}
      <ol aria-hidden="true" className="flex flex-wrap gap-1">
        {Array.from({ length: total }, (_, slot) => (
          <li
            key={slot}
            className={
              'h-4 w-4 rounded-full border-2 transition-colors '
              + (slot < engine
                ? (isDanger ? 'border-ember bg-ember' : 'border-brass bg-brass-light')
                : 'border-rivet bg-transparent')
            }
          />
        ))}
      </ol>
    </div>
  );
}
