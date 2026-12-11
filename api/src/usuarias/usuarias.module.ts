import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuaria } from './usuaria.entity';
import { UsuariasService } from './usuarias.service';

@Module({
  imports: [TypeOrmModule.forFeature([Usuaria])],
  providers: [UsuariasService],
  exports: [UsuariasService], // para que lo pueda usar el módulo de auth
})
export class UsuariasModule {}
