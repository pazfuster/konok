import { SetMetadata } from '@nestjs/common';

export const ES_PUBLICO = 'esPublico';

// @Publico() marca los endpoints que se pueden usar sin iniciar sesión.
export const Publico = () => SetMetadata(ES_PUBLICO, true);
