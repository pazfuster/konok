# KONOK

Aplicación para encontrar huecos libres en común **sin compartir el horario de nadie**.
Cada persona introduce su semana tipo y KONOK solo muestra los huecos en los que pueden todas.

Proyecto de TFG de 2º de DAM.

## Estructura

| Carpeta | Qué contiene                                            | Tecnologías                 |
| ------- | ------------------------------------------------------- | --------------------------- |
| `/api`  | El servidor: guarda los datos y calcula los huecos      | NestJS, TypeORM, PostgreSQL |
| `/app`  | La aplicación que ve la usuaria, instalable en el móvil | Ionic, Angular, TypeScript  |

## Claves y privacidad

Las claves van en un archivo `.env`, que nunca se sube a git.
En `api/.env.example` está la plantilla con los nombres de las variables.

## Despliegue

La app se publica en Netlify, la API en Render y la base de datos en Neon.
Los pasos y el porqué de cada decisión están en [DESPLIEGUE.md](DESPLIEGUE.md).
