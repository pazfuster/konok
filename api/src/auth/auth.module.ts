import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { GruposModule } from '../grupos/grupos.module';
import { UsuariasModule } from '../usuarias/usuarias.module';
import { AuthController } from './auth.controller';
import { DIAS_SESION } from './cookies';
import { GoogleStrategy } from './google.strategy';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    UsuariasModule,
    GruposModule, // para entrar como invitada desde un enlace
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: `${DIAS_SESION}d`, algorithm: 'HS256' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [GoogleStrategy, JwtStrategy],
})
export class AuthModule {}
