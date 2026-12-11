import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import type { Response } from 'express';

// Si falla el inicio de sesión (por ejemplo, si cancela en Google),
// vuelve a la app en vez de mostrar un error técnico.
@Catch()
export class ErrorLoginFilter implements ExceptionFilter {
  private readonly logger = new Logger(ErrorLoginFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    this.logger.warn(error instanceof Error ? error.message : 'Error de login');
    host
      .switchToHttp()
      .getResponse<Response>()
      .redirect(`${process.env.APP_URL}/entrar?error=google`);
  }
}
