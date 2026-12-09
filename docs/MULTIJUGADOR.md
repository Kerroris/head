# Guía: activar el multijugador en línea

El modo **En este dispositivo** funciona sin configurar nada. El modo **En línea** (salas con código e invitación por enlace) necesita una base de datos Redis donde el servidor guarda cada sala. Kill Engine usa **Upstash Redis**, que tiene un plan gratuito suficiente para jugar con amigos.

Para jugar desde varios dispositivos conectados a la misma red, consulta la guía de [Red local](../README.md#jugar-en-red-local).

Mientras no esté conectada, crear o unirse a una sala responde con el aviso «Servidor sin base de datos configurada» (error 503).

Tiempo estimado: 5 minutos. No hace falta tocar código.

## 1. Crear la base de datos desde Vercel

1. Entra a [vercel.com](https://vercel.com) y abre el proyecto **kill-engine**.
2. Ve a la pestaña **Storage**.
3. Pulsa **Create Database** (o **Browse Marketplace**) y elige **Upstash** → **Upstash for Redis**.
4. Acepta los términos de Upstash si es la primera vez (Vercel crea la cuenta de Upstash por ti).
5. Configura la base:
   - **Plan:** Free.
   - **Región primaria:** la misma de las funciones del proyecto, **Washington, D.C., USA (iad1 / us-east-1)**. Así cada jugada tarda menos.
   - **Nombre:** por ejemplo `kill-engine-salas`.
6. Pulsa **Create**.

## 2. Conectarla al proyecto

1. Al terminar, Vercel muestra **Connect Project**. Elige **kill-engine**.
2. Marca los entornos **Production** y **Preview** (Development es opcional).
3. Deja el prefijo de variables tal como viene y pulsa **Connect**.

Vercel agrega solas las variables de entorno. El servidor reconoce cualquiera de estos dos pares, no tienes que copiar nada a mano:

| Par | Variables |
|---|---|
| Upstash directo | `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` |
| Integración de Vercel | `KV_REST_API_URL` y `KV_REST_API_TOKEN` |

Si existen los dos pares, se usa el de `UPSTASH_*`. Nunca pegues estos valores en el repositorio ni en un chat: el token da acceso de escritura a la base.

## 3. Volver a desplegar

Las variables nuevas solo llegan a los despliegues que se hagan **después** de conectarlas.

1. Ve a **Deployments**.
2. En el despliegue más reciente de Production, abre el menú **⋯** y elige **Redeploy**.
3. Espera a que diga **Ready** (menos de un minuto).

## 4. Comprobar que funciona

1. Abre `https://kill-engine.vercel.app/api/health`: debe responder `{"ok":true}`.
2. En la portada elige **En línea** → **Crear sala**, escribe tu nombre, elige circuito, modo, coches y tu color, y pulsa crear.
3. En la sala de espera pulsa **Copiar enlace** y abre ese enlace en otro dispositivo (o en una ventana privada). Elige nombre y un color libre y entra.
4. Cuando estén todos, el anfitrión pulsa **Iniciar carrera**. La IA maneja los coches vacíos. Antes de iniciar, el anfitrión puede desactivar **Permitir relevos durante la carrera**.

Si la sala se crea y el segundo jugador entra, el multijugador ya está activo.

## Problemas comunes

| Síntoma | Causa | Solución |
|---|---|---|
| «Servidor sin base de datos configurada» (503) | Falta la base o no se volvió a desplegar | Revisa el paso 2 y haz **Redeploy** (paso 3) |
| «Ese color ya está ocupado» | Otro jugador eligió ese color | Elige otro color; en la sala de espera puedes cambiarlo |
| «La sala está llena» o «No quedan coches de la IA disponibles» | Se ocuparon todos los lugares disponibles | Pide al anfitrión una sala nueva |
| «El anfitrión desactivó los relevos durante la carrera» | La carrera ya comenzó y el anfitrión desactivó esa opción en el vestíbulo | Pide al anfitrión una sala nueva |
| Demasiadas peticiones (429) | Límite por conexión: 10 salas nuevas o 30 ingresos cada 10 minutos | Espera unos minutos |
| La sala ya no existe | Las salas vencen 6 h después de la última jugada, o 2 h después de terminar | Crea una sala nueva |

## Probarlo en tu computadora (opcional)

Sin credenciales, `npm run dev:api` guarda las salas en memoria: sirve para probar el modo en línea en tu equipo, pero las salas se borran al reiniciar.

Para probar contra la base real de Upstash, define en tu terminal `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` (cópialos de la pestaña **Storage** → tu base → **.env.local**) y ejecuta:

```bash
npm run smoke:upstash
```

La prueba crea llaves temporales, comprueba escrituras simultáneas y vencimientos, y las borra al terminar.

## Costos

El plan Free de Upstash no cobra y alcanza para partidas entre amigos: cada jugada usa pocos comandos y las salas se borran solas. Puedes revisar el consumo en la pestaña **Storage** de Vercel. Solo pagarías si tú cambias la base a un plan de pago.
