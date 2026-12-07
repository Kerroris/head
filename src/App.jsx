import { motion } from 'framer-motion';
import { Flag, Flame, Gauge, Users } from 'lucide-react';

const TRACK_PREVIEWS = [
  { id: 'monaco', name: 'Mónaco', src: '/assets/tracks/monaco.webp' },
  { id: 'suzuka', name: 'Suzuka', src: '/assets/tracks/suzuka.webp' },
  { id: 'knockhill', name: 'Knockhill', src: '/assets/tracks/knockhill.webp' },
  { id: 'montjuic', name: 'Montjuïc', src: '/assets/tracks/montjuic.webp' },
  { id: 'nurburgring', name: 'Nürburgring Süd', src: '/assets/tracks/nurburgring.webp' },
];

export default function App() {
  return (
    <div className="min-h-screen bg-[#0e191c] text-stone-100">
      <header className="border-b border-white/10 bg-[#132226]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#df4537] font-black tracking-wider text-white">
              MR
            </span>
            <div>
              <p className="text-sm font-bold tracking-widest text-white">MOTOR ROJO</p>
              <p className="text-xs text-stone-400">Grand Prix de Cartas</p>
            </div>
          </div>
          <span className="rounded-full border border-white/15 px-3 py-1 text-xs text-stone-300">
            React · Vite · Tailwind v4
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-10 px-6 py-10">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="grid gap-6 rounded-2xl border border-white/10 bg-[#17282c] p-6 md:grid-cols-[1.2fr_1fr]"
        >
          <div className="space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#df4537]/15 px-3 py-1 text-xs font-semibold text-[#ff796b]">
              <Flag className="h-3.5 w-3.5" />
              Base lista para carrera
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-white">
              Motor Rojo · Scaffold Web
            </h1>
            <p className="text-sm leading-relaxed text-stone-300">
              Gestión de marchas, calor del motor, estrés, rebufo y salas multijugador privadas de
              hasta ocho pilotos.
            </p>
            <div className="grid grid-cols-3 gap-3 pt-2 text-xs text-stone-300">
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <Gauge className="mb-1.5 h-4 w-4 text-[#e4b53b]" />
                Marchas 1–4
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <Flame className="mb-1.5 h-4 w-4 text-[#df4537]" />
                Control de calor
              </div>
              <div className="rounded-xl border border-white/10 bg-black/20 p-3">
                <Users className="mb-1.5 h-4 w-4 text-[#397fca]" />
                2 a 8 pilotos
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-white/10 bg-black/30">
            <img
              src="/assets/card-art.webp"
              alt="Atlas original de ilustraciones para cartas de Motor Rojo"
              className="h-full w-full object-cover"
              loading="lazy"
            />
          </div>
        </motion.section>

        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-stone-400">
            Circuitos optimizados para web
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {TRACK_PREVIEWS.map((track) => (
              <article
                key={track.id}
                className="overflow-hidden rounded-xl border border-white/10 bg-[#17282c]"
              >
                <img
                  src={track.src}
                  alt={track.name}
                  className="aspect-[3/2] w-full object-cover"
                  loading="lazy"
                />
                <p className="px-3 py-2 text-xs font-medium text-stone-200">{track.name}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
