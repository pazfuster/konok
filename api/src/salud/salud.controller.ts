import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Publico } from '../auth/publico.decorator';

// Endpoint de prueba: GET /salud dice si la API y la base de datos funcionan.
@Publico()
@Controller('salud')
export class SaludController {
  // Nest nos da la conexión ya creada (inyección de dependencias)
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async comprobar() {
    try {
      // La consulta más sencilla posible: solo comprueba que hay respuesta
      await this.dataSource.query('SELECT 1');
    } catch {
      // Error 503, sin detalles internos para no dar pistas a un atacante
      throw new ServiceUnavailableException('La base de datos no responde');
    }
    return { api: 'ok', baseDeDatos: 'ok' };
  }
}
