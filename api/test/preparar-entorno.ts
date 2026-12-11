// Valores de mentira para los tests: así no necesitan las claves reales.
// La base de datos sí es la de tu .env.
process.env.APP_URL = 'http://localhost:8100';
process.env.GOOGLE_CLIENT_ID = 'id-de-prueba';
process.env.GOOGLE_CLIENT_SECRET = 'secreto-de-prueba';
process.env.GOOGLE_CALLBACK_URL = 'http://localhost:3000/auth/google/callback';
process.env.JWT_SECRET = 'clave-solo-para-los-tests-de-konok-1234567890';
