# Motor Rojo · Grand Prix de Cartas

Juego de carreras táctico por turnos de **2 a 8 pilotos** inspirado en *Heat: Pedal to the Metal*, construido como aplicación web moderna con soporte para partidas locales (en una misma pantalla o red local) y salas multijugador en línea con mano privada por jugador.

---

## Cómo jugar

### En esta computadora (local o red local)

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. En una terminal, levanta la API local en memoria (puerto `4317`):
   ```bash
   npm run dev:api
   ```
3. En otra terminal, inicia el servidor de desarrollo de Vite:
   ```bash
   npm run dev
   ```
4. Abre la URL local que muestra Vite (por defecto `http://localhost:5173`). Las peticiones a `/api/*` se redirigen automáticamente hacia `http://127.0.0.1:4317`.

Para servir la versión compilada y la API desde un solo proceso, ejecuta `npm run build` y después `npm start`. El servidor escucha en `127.0.0.1:4317` por defecto. Puedes cambiar el puerto con `PORT`. Para jugar en la misma red local, configura `HOST=0.0.0.0` antes de ejecutar `npm start` y comparte la dirección de tu equipo en esa red con el puerto correspondiente.

Las salas locales se pierden al reiniciar el servidor. No necesitas credenciales para jugar en local.

### En línea (Vercel + Upstash Redis)

1. Crea una base de datos en Upstash Redis o conecta la integración de Upstash Redis al proyecto en Vercel.
2. Configura las variables de entorno del proyecto en Vercel para cada ambiente que vayas a desplegar. Usa `.env.example` como plantilla:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
   La API también acepta el par `KV_REST_API_URL` y `KV_REST_API_TOKEN`. Si ambos pares están completos, se usa el de Upstash. Sin un par completo, las operaciones de sala en Vercel devuelven 503.
3. Despliega el proyecto en Vercel:
   - El frontend estático se construye con `npm run build` hacia `dist/`.
   - Las rutas `/api/*` se ejecutan como funciones Serverless de Vercel respaldadas por **Upstash Redis** para almacenar el estado de las salas con atomicidad y baja latencia.
4. Crea una sala desde **Nueva carrera → Crear sala**, comparte el código de sala y cada piloto se une desde su propio navegador viendo únicamente sus cartas.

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
| `npm run test:api` | `node tests-api.js` | Prueba la lógica de salas y los manejadores HTTP con memoria y Redis simulado, sin levantar un servidor. |
| `npm run test:network` | `node tests-network.js` | Prueba flujo multijugador de 8 clientes contra la API local en `127.0.0.1:4317`. |
| `npm run test:simultaneous` | `node tests-concurrent.js` | Prueba confirmaciones simultáneas de 8 pilotos contra la API local. |
| `npm run optimize:assets` | `node scripts/optimize-assets.cjs` | Regenera las versiones WebP optimizadas en `public/assets/` a partir de `assets/`. |

---

## Arquitectura

- **Frontend**: React + Vite (`vite.config.mjs`), Tailwind CSS v4 (`@tailwindcss/vite`), Framer Motion y Lucide Icons (`lucide-react`).
- **Motor de juego**: `engine.js` en CommonJS/UMD, compartido entre el navegador, el servidor local y las pruebas automatizadas en Node.js.
- **Backend / Estado**:
  - **Local**: `server.js` usa Node HTTP y un almacén en memoria con capacidad de 500 salas.
  - **Producción (Vercel)**: las funciones en `/api/*` usan `@upstash/redis` para actualizar el estado de las salas de forma atómica.
  - Ambos comparten la lógica de `lib/rooms.js`. Las salas vencen 6 horas después de la última escritura, o 2 horas después de terminar la carrera.
  - En `POST /api/room/:code`, el campo `revision` del comando `action` lleva `state.revision` y el campo `round` del comando `plan` lleva `state.round`. La propiedad `revision` en la raíz de la respuesta corresponde a la sala.

  Antes de desplegar, ejecuta una sola vez `npm run smoke:upstash` con `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` en el entorno, o con el par `KV_REST_API_URL` y `KV_REST_API_TOKEN`. La prueba usa el almacén de producción para verificar escrituras concurrentes, scripts Lua y vencimientos, y elimina las llaves de su prefijo temporal al terminar. Con `SMOKE_FAKE=1` puedes hacer una prueba local sin credenciales ni red.
- **Assets web optimizados**: `public/assets/card-art.webp` y `public/assets/tracks/*.webp` generados con `sharp` a partir de los archivos maestros de `assets/`.

---

## Seguridad y Open Source

- **Sin secretos en el repositorio**: las credenciales de Upstash Redis se leen únicamente desde variables de entorno (`.env.local` está ignorado en `.gitignore`). Nunca subas `.env` ni tokens reales.
- **Privacidad de manos en servidor**: `publicState()` filtra mazos, descartes y manos de otros jugadores antes de enviar el estado por red; cada jugador se autentica mediante un token aleatorio por asiento.
- **Higiene del despliegue**: `.vercelignore` excluye manuales comerciales, archivos de impresión pesados (`.docx`, `.pdf`, `.jpg` originales de gran formato), modelos 3D `.stl` y pruebas.
- **Licencia y créditos**: proyecto educativo sin fines de lucro. Consulta [`CREDITS.md`](./CREDITS.md) para ver los créditos de circuitos, tableros comunitarios y arte original.
