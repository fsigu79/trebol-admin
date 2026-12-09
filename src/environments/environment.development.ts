export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  /** Sitio público (trebol-web): botón "Ver sitio web" de la barra superior. */
  siteUrl: 'http://localhost:4200',
  useMocks: false,
  /** SOLO DESARROLLO: entra sin login (requiere AUTH_DEV_BYPASS=true en backend/.env). Poner false para probar el login. */
  devAuthBypass: true,
};
