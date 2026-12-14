import {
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
import type { Request, Response } from 'express';
import { Usuaria } from '../usuarias/usuaria.entity';
import { UsuariasService } from '../usuarias/usuarias.service';
import { COOKIE_SESION, DIAS_SESION, opcionesCookie } from './cookies';
import { ErrorLoginFilter } from './error-login.filter';
import { GoogleInicioGuard, GoogleVueltaGuard } from './google.guards';
import { Publico } from './publico.decorator';
import { UsuariaActual } from './usuaria-actual.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usuariasService: UsuariasService,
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

    // El JWT solo lleva el id: su contenido va firmado, pero no cifrado
    const jwt = this.jwtService.sign({ sub: usuaria.id });
    res.cookie(COOKIE_SESION, jwt, {
      ...opcionesCookie(),
      maxAge: DIAS_SESION * 24 * 60 * 60 * 1000,
    });

    // La primera vez, directa a rellenar el horario
    const pantalla = esNueva ? 'mi-horario' : 'inicio';
    res.redirect(`${process.env.APP_URL}/${pantalla}`);
  }

  // GET /auth/yo -> quién ha iniciado sesión
  @Get('yo')
  yo(@UsuariaActual() usuaria: Usuaria) {
    return { nombre: usuaria.nombre, email: usuaria.email };
  }

  // POST /auth/salir -> cierra la sesión borrando la cookie
  @Publico()
  @HttpCode(204)
  @Post('salir')
  salir(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE_SESION, opcionesCookie());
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
