export const environment = {
  production: true,
  /** Base de la API de ../backend (NestJS, prefijo global /api). */
  apiUrl: '/api',
  /** Sitio público (trebol-web) para el botón "Ver sitio web". Vacío = el botón no se muestra. */
  siteUrl: '',
  /** true = usa adaptadores en memoria (sin backend). */
  useMocks: false,
  /** Nunca true en producción: el login es obligatorio. */
  devAuthBypass: false,
};
