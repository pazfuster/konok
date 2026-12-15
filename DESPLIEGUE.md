# Despliegue de KONOK

KONOK se publica en tres servicios gratuitos:

| Pieza         | Servicio | Dirección (ejemplo)              |
| ------------- | -------- | -------------------------------- |
| App (Ionic)   | Netlify  | `https://konok.netlify.app`      |
| API (NestJS)  | Render   | `https://konok-api-974o.onrender.com` |
| Base de datos | Neon     | (solo la conoce la API)          |

## Cómo encajan

```
Navegador ──► Netlify (app)
                 │  /api/*  ── reenvío ──►  Render (API) ──►  Neon (PostgreSQL)
```

- La persona solo habla con **Netlify**. Netlify sirve la app y reenvía todo lo
  que empieza por `/api` a la API de Render (`netlify.toml`), igual que
  `proxy.conf.json` en desarrollo.
- Para el navegador, app y API están en **el mismo dominio**: la cookie de
  sesión (`httpOnly`, `sameSite: lax`, `secure`) viaja sola y no hace falta
  abrir CORS a nadie.
- Por eso Google vuelve a `https://<app>/api/auth/google/callback`: la cookie
  se crea en el dominio de la app.

## Base de datos en producción: migraciones

En desarrollo, TypeORM crea las tablas solo (`synchronize`). En producción eso
está apagado, porque un cambio en una entidad podría borrar datos reales. En su
lugar se usan **migraciones**: archivos en `api/src/migraciones` con el SQL
exacto. La API las ejecuta al arrancar (`migrationsRun`) y apunta en la tabla
`migrations` cuáles ya se han hecho, así que cada una se ejecuta una sola vez.

Si más adelante cambias una entidad, hace falta una migración nueva. TypeORM
la escribe comparando las entidades con una base de datos que tenga **solo las
migraciones anteriores** (la de desarrollo no sirve: `synchronize` ya la ha
cambiado):

1. En Neon, crea una base de datos vacía (por ejemplo `konok_migraciones`) y
   pon su cadena de conexión como `DATABASE_URL` en `api/.env` (apunta la de
   antes para volver a ponerla).
2. `npm run migracion:ejecutar` (deja esa base como producción).
3. `npm run migracion:generar -- src/migraciones/NombreDelCambio`
4. Revisa el SQL del archivo nuevo, vuelve a poner tu `DATABASE_URL` y borra
   la base vacía en Neon.

## Variables de entorno en Render

| Variable               | Valor                                                   |
| ---------------------- | ------------------------------------------------------- |
| `NODE_ENV`             | `production` (ya viene en `render.yaml`)                |
| `JWT_SECRET`           | la genera Render (ya viene en `render.yaml`)            |
| `APP_URL`              | `https://<tu-app>.netlify.app` (sin `/` al final)       |
| `DATABASE_URL`         | la cadena de conexión de la base `konok_prod` de Neon   |
| `GOOGLE_CLIENT_ID`     | el de Google Cloud                                      |
| `GOOGLE_CLIENT_SECRET` | el de Google Cloud                                      |
| `GOOGLE_CALLBACK_URL`  | `https://<tu-app>.netlify.app/api/auth/google/callback` |

Las claves solo se escriben en el panel de Render, nunca en el repositorio.

## Limitaciones del plan gratuito

- Render **duerme la API** tras 15 minutos sin uso y tarda unos 50 segundos en
  despertar. La primera petición después de un rato puede fallar o tardar:
  basta con recargar.
- El aviso diario de las 10:00 solo se envía si la API está despierta; por eso
  también se ejecuta cada vez que la API arranca.
