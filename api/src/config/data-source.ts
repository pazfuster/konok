import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { ENTIDADES } from './entidades';

// Conexión que usa la herramienta de migraciones de TypeORM
// (npm run migracion:generar). La API no usa este archivo.
if (existsSync('.env')) {
  process.loadEnvFile('.env'); // lee api/.env (función propia de Node)
}

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: ENTIDADES,
  migrations: [`${__dirname}/../migraciones/*.{ts,js}`],
});
