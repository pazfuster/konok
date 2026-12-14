import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

// Seguridad común a todas las peticiones.
// Está aparte de main.ts para que los tests usen la misma configuración.
export function configurarApp(app: INestApplication) {
  // En internet, cada petición pasa por dos intermediarios antes de llegar
  // a la API: Netlify (que reenvía /api) y Render. Así Express toma la IP
  // de la persona de la cabecera X-Forwarded-For y no la del intermediario.
  // Sin esto, el límite de peticiones contaría a todo el mundo como una sola IP.
  if (process.env.NODE_ENV === 'production') {
    (app as NestExpressApplication).set('trust proxy', 2);
  }

  // Añade cabeceras de seguridad a las respuestas
  app.use(helmet());

  // Permite leer las cookies en req.cookies
  app.use(cookieParser());

  // Solo la app de KONOK puede llamar a la API desde un navegador.
  // credentials: permite que la petición lleve la cookie de sesión.
  app.enableCors({ origin: process.env.APP_URL, credentials: true });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // solo acepta los campos que esperamos...
      forbidNonWhitelisted: true, // ...y da error si llega alguno de más
      transform: true, // convierte los datos al tipo indicado
    }),
  );
}
