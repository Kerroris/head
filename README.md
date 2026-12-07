# Motor Rojo · Grand Prix de Cartas

Juego de carreras táctico por turnos de **2 a 8 pilotos** inspirado en *Heat: Pedal to the Metal*, construido como aplicación web moderna con soporte para partidas locales (en una misma pantalla o red local) y salas multijugador en línea con mano privada por jugador.

---

## Cómo jugar

### En esta computadora (local o red local)

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. En una terminal, levanta la API local (puerto `4317`):
   ```bash
   npm run dev:api
   ```
3. En otra terminal, inicia el servidor de desarrollo de Vite:
   ```bash
   npm run dev
   ```
4. Abre la URL local que muestra Vite (por defecto `http://localhost:5173`). Las peticiones a `/api/*` se redirigen automáticamente hacia `http://127.0.0.1:4317`.

Para jugar con amigos en la misma red local, comparte la dirección IP de tu equipo o usa una sala compartida en el despliegue en Vercel.

### En línea (Vercel + Upstash Redis)

1. Configura las variables de entorno en Vercel (puedes usar `.env.example` como plantilla):
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
2. Despliega el proyecto en Vercel:
   - El frontend estático se construye con `npm run build` hacia `dist/`.
   - Las rutas `/api/*` se ejecutan como funciones Serverless de Vercel respaldadas por **Upstash Redis** para almacenar el estado de las salas con atomicidad y baja latencia.
3. Crea una sala desde **Nueva carrera → Crear sala**, comparte el código de sala y cada piloto se une desde su propio navegador viendo únicamente sus cartas.

### Reglas rápidas de ronda

1. **Planificación secreta**: elige tu marcha (`1` a `4`) y selecciona exactamente ese número de cartas. Cambiar 1 marcha es gratis; saltar 2 marchas cuesta `1` calor del motor.
2. **Revelado**: todos revelan en orden de carrera (del primero al último; la plaza A desempata).
3. **Adrenalina y Reacción**: en tu turno puedes enfriar calor de la mano al motor (1.ª marcha enfría hasta 3; 2.ª hasta 1), activar impulso (`+1` calor para robar carta básica extra) o usar adrenalina si vas al final del pelotón.
4. **Rebufo y Curvas**: terminar junto a otro coche o un espacio detrás otorga `+2` de avance sin sumar velocidad (sin cruzar la meta final). Exceder el límite de una curva cobra calor del motor; si no alcanza, ocurre trompo.
5. **Descarte y Robo**: puedes descartar cartas de velocidad sobrantes (no calor ni estrés) y robas hasta volver a `7` cartas.

---

## Scripts disponibles

| Script | Comando | Descripción |
|---|---|---|
| `npm run dev` | `vite` | Inicia el servidor de desarrollo React + Vite con proxy `/api` a `127.0.0.1:4317`. |
| `npm run dev:api` | `node server.js` | Levanta el servidor API local en Node.js (`http://127.0.0.1:4317`). |
| `npm run build` | `vite build` | Genera el bundle de producción en `dist/`. |
| `npm test` | `node tests.js` | Ejecuta la batería de 19 pruebas unitarias y de simulación del motor (`engine.js`). |
| `npm run test:network` | `node tests-network.js` | Prueba flujo multijugador de 8 clientes contra la API local en `127.0.0.1:4317`. |
| `npm run test:simultaneous` | `node tests-concurrent.js` | Prueba confirmaciones simultáneas de 8 pilotos contra la API local. |
| `npm run optimize:assets` | `node scripts/optimize-assets.cjs` | Regenera las versiones WebP optimizadas en `public/assets/` a partir de `assets/`. |

---

## Arquitectura

- **Frontend**: React + Vite (`vite.config.mjs`), Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion y Lucide Icons (`lucide-react`).
- **Motor de juego**: `engine.js` en CommonJS/UMD, compartido entre el navegador, el servidor local y las pruebas automatizadas en Node.js.
- **Backend / Estado**:
  - **Local**: `server.js` (Node HTTP nativo en puerto `4317` con persistencia efímera en `.local/`).
  - **Producción (Vercel)**: Serverless Functions (`/api/*`) + `@upstash/redis` para gestión de salas y turnos concurrentes.
- **Assets web optimizados**: `public/assets/card-art.webp` y `public/assets/tracks/*.webp` generados con `sharp` a partir de los archivos maestros de `assets/`.

---

## Seguridad y Open Source

- **Sin secretos en el repositorio**: las credenciales de Upstash Redis se leen únicamente desde variables de entorno (`.env.local` está ignorado en `.gitignore`). Nunca subas `.env` ni tokens reales.
- **Privacidad de manos en servidor**: `publicState()` filtra mazos, descartes y manos de otros jugadores antes de enviar el estado por red; cada jugador se autentica mediante un token aleatorio por asiento.
- **Higiene del despliegue**: `.vercelignore` excluye manuales comerciales, archivos de impresión pesados (`.docx`, `.pdf`, `.jpg` originales de gran formato), modelos 3D `.stl` y pruebas.
- **Licencia y créditos**: proyecto educativo sin fines de lucro. Consulta [`CREDITS.md`](./CREDITS.md) para ver los créditos de circuitos, tableros comunitarios y arte original.
