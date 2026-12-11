import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';

// Seguridad común a todas las peticiones.
// Está aparte de main.ts para que los tests usen la misma configuración.
export function configurarApp(app: INestApplication) {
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
