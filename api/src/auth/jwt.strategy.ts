import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { Strategy } from 'passport-jwt';
import { UsuariasService } from '../usuarias/usuarias.service';
import { COOKIE_SESION } from './cookies';

// Cómo se comprueba la sesión en cada petición.
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly usuariasService: UsuariasService,
  ) {
    super({
      // Dónde está el JWT: en la cookie de sesión
      jwtFromRequest: (req: Request) =>
        (req.cookies as Record<string, string>)?.[COOKIE_SESION] ?? null,
      // Con qué clave se comprueba la firma
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
      algorithms: ['HS256'],
    });
  }

  // Passport llama aquí si la firma es buena y el JWT no ha caducado.
  // Buscamos a la usuaria por si ha borrado su cuenta.
  async validate(contenido: { sub: string }) {
    const usuaria = await this.usuariasService.buscarPorId(contenido.sub);
    if (!usuaria) {
      throw new UnauthorizedException();
    }
    return usuaria; // Passport lo guarda en req.user
  }
}
