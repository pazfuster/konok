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
}
