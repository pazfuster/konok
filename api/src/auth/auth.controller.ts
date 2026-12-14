import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { GruposService } from '../grupos/grupos.service';
import { Usuaria } from '../usuarias/usuaria.entity';
import { UsuariasService } from '../usuarias/usuarias.service';
import {
  COOKIE_SESION,
  DIAS_SESION,
  DIAS_SESION_INVITADA,
  opcionesCookie,
} from './cookies';
import { EntrarInvitadaDto } from './dto/entrar-invitada.dto';
import { ErrorLoginFilter } from './error-login.filter';
import { GoogleInicioGuard, GoogleVueltaGuard } from './google.guards';
import { Publico } from './publico.decorator';
import { UsuariaActual } from './usuaria-actual.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usuariasService: UsuariasService,
    private readonly gruposService: GruposService,
  ) {}

  // GET /auth/google -> lleva a la pantalla de Google (lo hace el guard)
  @Publico()
  @UseGuards(GoogleInicioGuard)
  @Get('google')
  entrar() {}

  // GET /auth/google/callback -> aquí vuelve la persona desde Google
  @Publico()
  @UseFilters(ErrorLoginFilter)
  @UseGuards(GoogleVueltaGuard)
  @Get('google/callback')
  volverDeGoogle(@Req() req: Request, @Res() res: Response) {
    // Lo que devolvió GoogleStrategy.validate()
    const { usuaria, esNueva } = req.user as {
      usuaria: Usuaria;
      esNueva: boolean;
    };

    this.ponerSesion(res, usuaria.id, DIAS_SESION);

    // La primera vez, directa a rellenar el horario
    const pantalla = esNueva ? 'mi-horario' : 'inicio';
    res.redirect(`${process.env.APP_URL}/${pantalla}`);
  }

  // POST /auth/invitada -> entrar SIN cuenta desde un enlace de invitación.
  // Solo con el nombre: se crea la invitada, se une al grupo y recibe la
  // misma cookie de sesión que las demás. A partir de aquí pasa por los
  // mismos guards: solo ve los grupos en los que está.
  // Límite estricto (10 por minuto, como al abrir una invitación) para que no se puedan probar códigos.
  @Publico()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('invitada')
  async entrarComoInvitada(
    @Body() datos: EntrarInvitadaDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { grupoId, invitadaId } = await this.gruposService.unirseComoInvitada(
      datos.codigo,
      datos.nombre,
    );
    this.ponerSesion(res, invitadaId, DIAS_SESION_INVITADA);
    return { grupoId };
  }

  // GET /auth/yo -> quién ha iniciado sesión
  @Get('yo')
  yo(@UsuariaActual() usuaria: Usuaria) {
    return {
      nombre: usuaria.nombre,
      email: usuaria.email,
      invitada: usuaria.email === null,
    };
  }

  // POST /auth/salir -> cierra la sesión borrando la cookie
  @Publico()
  @HttpCode(204)
  @Post('salir')
  salir(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_SESION, opcionesCookie());
  }

  // El JWT solo lleva el id: su contenido va firmado, pero no cifrado
  private ponerSesion(res: Response, usuariaId: string, dias: number) {
    const jwt = this.jwtService.sign(
      { sub: usuariaId },
      { expiresIn: `${dias}d` },
    );
    res.cookie(COOKIE_SESION, jwt, {
      ...opcionesCookie(),
      maxAge: dias * 24 * 60 * 60 * 1000,
    });
  }

  // DELETE /auth/yo -> borra la cuenta y todos sus datos, y cierra la sesión
  @HttpCode(204)
  @Delete('yo')
  async borrarCuenta(
    @UsuariaActual() usuaria: Usuaria,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.usuariasService.borrar(usuaria.id);
    res.clearCookie(COOKIE_SESION, opcionesCookie());
  }
}
