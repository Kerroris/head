# Kill Engine · Resistencia 1966

Juego de carreras táctico por turnos para **2 a 10 pilotos**, con 9 circuitos, 5 modos de juego, motor de reglas en Node y una interfaz web en React. Es un proyecto abierto, **sin fines de lucro**, inspirado en las mecánicas de un juego de mesa de carreras (gestión de marchas, calor del motor, estrés, adrenalina y rebufo). No tiene afiliación con los autores ni con las editoriales del juego original y no incluye logotipos comerciales. Consulta [`CREDITS.md`](./CREDITS.md).

Hay tres formas de jugar:

- **En este dispositivo**: todos los pilotos comparten la misma pantalla.
- **Red local**: cada piloto juega en su dispositivo conectado a la misma red. El navegador del anfitrión hospeda la partida.
- **En línea**: una persona crea una sala, comparte el código y cada piloto entra desde su navegador; el servidor solo le muestra su propia mano.

---

## Jugar en red local

1. En el [sitio de Kill Engine](https://kill-engine.vercel.app/), elige **Red local** → **Crear sala**.
2. Los jugadores conectados a la misma red pueden elegir **Red local** → **Unirme a una sala** y seleccionar **Unirme** junto a la sala detectada. También pueden usar el código de la sala o el enlace del anfitrión.
3. Los invitados pueden marcarse **Listo** en la sala. El anfitrión ve los estados y pulsa **Iniciar carrera** cuando estén preparados. Mantén abierta su pestaña.

El sitio usa internet para cargar el juego y conectar los navegadores. Las jugadas viajan directamente por la red local. Si la red de invitados aísla los dispositivos entre sí, conéctalos a una red que permita la comunicación entre ellos.

Si un jugador elige **Salir** durante la carrera, la IA toma su coche. Si sale el anfitrión de una partida en el navegador, su pestaña debe seguir abierta para que los demás puedan continuar.

Si la carrera ya empezó, elige **Relevar IA** junto a la sala detectada o usa su código. En el vestíbulo, el anfitrión puede desactivar **Permitir relevos durante la carrera**. Con el permiso activo y un coche de IA disponible, recibes el coche con su posición, cartas y estado de motor actuales.

Al crear la partida, elige **Tiempo**. **Corto** da 30 s para planear y 15 s para resolver el turno. **Mediano** da 60 s y 30 s. **Por turnos** espera a que cada piloto termine. Si se acaba el tiempo, la IA completa lo que falte. El juego muestra un aviso y registra el turno en la bitácora. El piloto vuelve a jugar en su próximo turno.

### Hospedar sin internet

Si necesitas abrir el juego en una red sin internet, puedes servirlo desde una computadora con el proyecto compilado.

En la computadora anfitriona, desde la carpeta del juego y con Node.js y npm instalados, ejecuta:

```bash
npm install
npm run build
npm run start:lan
```

1. El anfitrión abre la dirección que muestra la terminal, por ejemplo `http://192.168.1.24:4317/?lan`, y elige **Red local** → **Crear sala**.
2. El anfitrión pulsa **Copiar enlace** y lo comparte. Los demás jugadores se conectan a la misma red y abren ese enlace. También pueden abrir la dirección de la terminal y elegir **Unirme con código**.
3. Cuando estén todos, el anfitrión pulsa **Iniciar carrera**. Cada piloto ve su propia mano y puede recuperar su asiento recargando la página en el mismo navegador y desde la misma dirección.

La descarga de las dependencias requiere internet. Después de compilar, el juego y la sala se sirven desde la computadora anfitriona sin Redis. Deja la terminal abierta durante la partida aunque transfieras el control de la sala a otro piloto. Al cerrar el servidor se pierden las salas de red local.

Si otro dispositivo no puede abrir el enlace, comprueba que los dos estén en la misma red y que el firewall de la computadora anfitriona permita a Node.js recibir conexiones en redes privadas. Si la terminal muestra varias direcciones, usa la de la red que comparten los jugadores. El puerto predeterminado es `4317` y se puede cambiar con `PORT`. Usa `HOST` si quieres escuchar en la dirección IPv4 de una sola interfaz.

---

## Ejecutar el juego para desarrollo

Requiere Node.js y npm.

```bash
npm install
```

**Opción A · desarrollo** (dos terminales):

```bash
npm run dev:api   # API local en memoria, http://127.0.0.1:4317
npm run dev       # Vite; reenvía /api/* hacia 127.0.0.1:4317
```

Abre la URL que muestra Vite (por defecto `http://localhost:5173`).

**Opción B · un solo proceso**:

```bash
npm run build     # genera dist/
npm start         # sirve dist/ y la API en 127.0.0.1:4317
```

Variables opcionales de `npm start` / `npm run dev:api`: `PORT` (por defecto `4317`), `HOST` (por defecto `127.0.0.1`) y `TRUST_PROXY=1` si el servidor queda detrás de un proxy de confianza (ver [Límites](#límites-y-vencimientos)). Para habilitar las salas del modo **Red local**, usa `npm run start:lan`.

Las salas de desarrollo viven en memoria y se pierden al reiniciar el servidor. No se necesitan credenciales.

---

## Pruebas

| Comando | Qué prueba | Requiere |
|---|---|---|
| `npm test` | Motor de juego (`engine.js`): reglas, 9 pistas y simulaciones | — |
| `npm run test:api` | Salas y manejadores HTTP con almacén en memoria y Redis simulado | — |
| `npm run test:lan` | Partida completa por canal entre navegadores simulados | — |
| `npm run test:network` | Flujo multijugador de 8 clientes | `npm run dev:api` en marcha |
| `npm run test:simultaneous` | Confirmaciones simultáneas de 8 pilotos | `npm run dev:api` en marcha |
| `npm run smoke:upstash` | Almacén real de Upstash: escrituras concurrentes, scripts Lua, vencimientos | Credenciales de Upstash |

`test:network` y `test:simultaneous` apuntan a `http://127.0.0.1:4317`; si tu API corre en otra dirección, define `MOTOR_API` (por ejemplo `MOTOR_API=http://127.0.0.1:4400`). `smoke:upstash` limpia las llaves temporales que crea; con `SMOKE_FAKE=1` corre sin red ni credenciales.

---

## Despliegue en Vercel + Upstash Redis

Guía paso a paso para activar el modo en línea en Vercel: [docs/MULTIJUGADOR.md](docs/MULTIJUGADOR.md).

1. Crea una base de datos en [Upstash Redis](https://upstash.com), o añade la integración de Upstash desde el Marketplace de Vercel (esta inyecta `KV_REST_API_URL` y `KV_REST_API_TOKEN`, que la API también reconoce).
2. En Vercel, define las variables de entorno en **Production** y **Preview** (usa `.env.example` como plantilla):
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
3. Ejecuta una vez en tu equipo, con esos mismos valores en el entorno:
   ```bash
   npm run smoke:upstash
   ```
4. Importa el repositorio en Vercel. `vercel.json` ya indica framework Vite, `npm run build` y salida en `dist/`.
5. Despliega y comprueba `https://<tu-proyecto>.vercel.app/api/health`: debe responder `{"ok":true}`.
6. Crea una sala desde la pantalla de inicio (**Crear sala**) y entra con otro navegador usando el código.

Si en Vercel no hay un par completo de variables, las operaciones de sala responden **503** («Servidor sin base de datos configurada»). Si están ambos pares, se usa el de `UPSTASH_*`.

### Límites y vencimientos

- Las salas vencen **6 h** después de la última escritura, o **2 h** después de terminar la carrera.
- Límites por IP: crear sala 10 cada 10 min, unirse 30 cada 10 min, consultas a salas inexistentes 20 cada 10 min y 2400 peticiones por minuto a una sala. Este último valor se ajusta con `RATE_ROOM_PER_MIN`.
- Las peticiones se limitan a 32 KB.
- `TRUST_PROXY`: en Vercel se confía en las cabeceras del proxy de forma automática. En `server.js` solo se activa con `TRUST_PROXY=1`; no lo actives si el servidor está expuesto directamente.

---

## Seguridad

- Cabeceras en `vercel.json` y `server.js`: CSP restrictiva, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy` (y HSTS en Vercel).
- Cada asiento recibe un token aleatorio; el servidor guarda solo su hash SHA-256 y lo compara en tiempo constante.
- Las manos, mazos y descartes de otros pilotos nunca salen del servidor.
- Las IP no se guardan ni se devuelven: los límites usan un hash truncado.
- Sin secretos en el repositorio: las credenciales solo se leen del entorno. No subas `.env` ni tokens.

---

## Estructura del proyecto

```
engine.js            Motor de reglas (compartido por navegador, servidor y pruebas)
server.js            Servidor de desarrollo y red local: API en memoria + dist/
api/                 Funciones de Vercel (health, create, join, room/[code])
lib/                 Salas, HTTP, errores y almacenes (memoria / Upstash)
src/                 Interfaz React (pantallas, componentes, tablero, reglas)
public/              Imágenes web optimizadas (WebP) y favicon
assets/              Material original comunitario y de referencia (la app usa public/)
scripts/             smoke-upstash.cjs, optimize-assets.cjs
tests*.js            Pruebas del motor, la API y la red
vercel.json          Framework, funciones y cabeceras
```

`npm run optimize:assets` regenera los WebP de `public/assets/` a partir de `assets/` (usa `sharp`).

---

## Reglas resumidas

Cada ronda: planificación secreta (marcha y cartas) → revelado en orden de carrera → reacción (enfriar, impulso, adrenalina) → rebufo y curvas → descarte y robo. Las reglas completas están en el botón **Reglas** del juego; `rules.html` resume el alcance de esta adaptación.

---

## Licencia y créditos

Proyecto educativo y recreativo, sin fines de lucro. Los créditos de inspiración, circuitos y arte están en [`CREDITS.md`](./CREDITS.md). El contenido de `assets/` es material comunitario o de referencia y la app no lo usa directamente; los circuitos y las ilustraciones de la aplicación son una adaptación propia.
