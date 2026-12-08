import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';

// Semicircular dial in a 120x66 box: empty on the left, full on the right.
const PIVOT = { x: 60, y: 60 };
const RADIUS = 48;
const NEEDLE = 40;
const ZONES = [
  { from: 0, to: 0.3, color: '#c4271d' },
  { from: 0.3, to: 0.55, color: '#e6bd5c' },
  { from: 0.55, to: 1, color: '#1d4a37' },
];
const LOW_SHARE = 0.34;
const DOT = 'h-5 w-5 rounded-full border-2 border-ink ';

const pointAt = (share, radius) => {
  const angle = Math.PI * (1 - share);
  return [PIVOT.x + Math.cos(angle) * radius, PIVOT.y - Math.sin(angle) * radius];
};

function arc(from, to) {
  const [x1, y1] = pointAt(from, RADIUS);
  const [x2, y2] = pointAt(to, RADIUS);
  return 'M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'A' + RADIUS + ' ' + RADIUS + ' 0 0 1 '
    + x2.toFixed(1) + ' ' + y2.toFixed(1);
}

function Dial({ share }) {
  return (
    <svg viewBox="0 0 120 66" aria-hidden="true" className="h-auto w-28 shrink-0">
      <path d={arc(0, 1)} stroke="#19150f" strokeWidth="13" fill="none" strokeLinecap="butt" />
      {ZONES.map((zone) => (
        <path key={zone.from} d={arc(zone.from, zone.to)} stroke={zone.color} strokeWidth="8" fill="none" />
      ))}
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
        const [x1, y1] = pointAt(tick, RADIUS - 8);
        const [x2, y2] = pointAt(tick, RADIUS - 14);
        return <line key={tick} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#19150f" strokeWidth="2" />;
      })}
      <g transform={'translate(' + PIVOT.x + ' ' + PIVOT.y + ')'}>
        <motion.path
          d={'M-3 0L0 -' + NEEDLE + 'L3 0Z'}
          fill="#c4271d"
          stroke="#19150f"
          strokeWidth="1.4"
          strokeLinejoin="round"
          style={{ originX: 0.5, originY: 1 }}
          initial={false}
          animate={{ rotate: -90 + share * 180 }}
          transition={{ type: 'spring', stiffness: 120, damping: 11, mass: 0.8 }}
        />
        <circle r="5.5" fill="#f4ecd6" stroke="#19150f" strokeWidth="2" />
      </g>
    </svg>
  );
}

/**
 * Engine heat gauge: a dial with a needle and filled dots (heat still in the engine). The numbers
 * repeat it so colour is never the only signal; when little is left the flame shimmers. `handHeat`
 * is the heat in hand that cooling can give back.
 */
export default function EngineMeter({ engine, total, handHeat }) {
  const share = total ? Math.min(1, Math.max(0, engine / total)) : 0;
  const isLow = share <= LOW_SHARE;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow text-ink-soft">Calor del motor</p>
          <p className="display flex items-center gap-1 text-3xl">
            <span className={isLow ? 'heat-shimmer inline-flex' : 'inline-flex'}>
              <Flame aria-hidden="true" className="h-6 w-6 text-racing" />
            </span>
            {engine}<span className="text-lg text-ink-soft">/{total}</span>
          </p>
          <p className="text-xs font-semibold text-ink-soft">En tu mano: {handHeat} de calor</p>
        </div>
        <Dial share={share} />
      </div>
      <ol aria-hidden="true" className="flex flex-wrap gap-1">
        {Array.from({ length: total }, (_, slot) => {
          const filled = slot < engine;
          return (
            <motion.li
              key={slot}
              className={DOT}
              initial={false}
              animate={{ scale: filled ? 1 : 0.78, backgroundColor: filled ? '#c4271d' : 'rgba(196,39,29,0)' }}
              transition={{ type: 'spring', stiffness: 380, damping: 16, delay: slot * 0.025 }}
            />
          );
        })}
      </ol>
    </div>
  );
}
