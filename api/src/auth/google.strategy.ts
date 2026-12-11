import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-google-oauth20';
import { UsuariasService } from '../usuarias/usuarias.service';

// Cómo se inicia sesión con Google.
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    config: ConfigService,
    private readonly usuariasService: UsuariasService,
  ) {
    super({
      clientID: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: config.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['profile', 'email'], // solo pedimos el nombre y el email
    });
  }

  // Passport llama aquí cuando Google confirma quién es la persona.
  // Los tokens de Google no los necesitamos, así que no los guardamos.
  validate(_accessToken: string, _refreshToken: string, perfil: Profile) {
    const { email, email_verified: verificado } = perfil._json;
    if (!email || !verificado) {
      throw new UnauthorizedException('Google no ha verificado el email');
    }
    return this.usuariasService.buscarOCrear(
      email.toLowerCase(),
      perfil.displayName || email,
    );
  }
}
