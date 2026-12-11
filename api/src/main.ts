import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarApp } from './config/configurar-app';

// Punto de entrada: crea la aplicación y la deja escuchando peticiones.
async function arrancar() {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  await app.listen(process.env.PORT ?? 3000);
}
void arrancar();
