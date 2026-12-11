import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { randomBytes } from 'crypto';
import type { Request, Response } from 'express';
import { COOKIE_ESTADO, opcionesCookie } from './cookies';

// Paso 1: envía a la persona a Google.
// Mandamos un código aleatorio ("state") y guardamos una copia en una cookie.
@Injectable()
export class GoogleInicioGuard extends AuthGuard('google') {
  getAuthenticateOptions(contexto: ExecutionContext) {
    const state = randomBytes(32).toString('hex');
    contexto
      .switchToHttp()
      .getResponse<Response>()
      .cookie(COOKIE_ESTADO, state, {
        ...opcionesCookie(),
        maxAge: 10 * 60 * 1000, // 10 minutos
      });
    return { state, prompt: 'select_account' };
  }
}

// Paso 2: Google nos la devuelve. El código debe coincidir con la copia:
// así sabemos que el inicio de sesión empezó en este mismo navegador.
@Injectable()
export class GoogleVueltaGuard extends AuthGuard('google') {
  canActivate(contexto: ExecutionContext) {
    const http = contexto.switchToHttp();
    const req = http.getRequest<Request>();
    const esperado = (req.cookies as Record<string, string>)[COOKIE_ESTADO];
    http.getResponse<Response>().clearCookie(COOKIE_ESTADO, opcionesCookie());

    if (!esperado || req.query.state !== esperado) {
      throw new UnauthorizedException('Inicio de sesión no válido');
    }
    return super.canActivate(contexto); // continúa con GoogleStrategy
  }
}
