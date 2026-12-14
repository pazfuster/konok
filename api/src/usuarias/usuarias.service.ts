import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Usuaria } from './usuaria.entity';

@Injectable()
export class UsuariasService {
  constructor(
    @InjectRepository(Usuaria)
    private readonly usuarias: Repository<Usuaria>,
  ) {}

  buscarPorId(id: string) {
    return this.usuarias.findOneBy({ id });
  }

  // Al entrar con Google: si ya existe la devuelve y, si no, la crea.
  async buscarOCrear(email: string, nombre: string) {
    const existente = await this.usuarias.findOneBy({ email });
    if (existente) {
      return { usuaria: existente, esNueva: false };
    }
    const usuaria = await this.usuarias.save({ email, nombre });
    return { usuaria, esNueva: true };
  }

  // Borra la cuenta. Todas las tablas tienen ON DELETE CASCADE, así que
  // la base de datos borra a la vez todo lo suyo: actividades, franjas,
  // respuestas, sus quedadas, sus grupos (con todo lo de dentro) y el
  // hecho de ser miembro de los grupos de otras personas.
  async borrar(id: string) {
    await this.usuarias.delete({ id });
  }
}
