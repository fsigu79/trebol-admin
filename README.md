# trebol-admin

Proyecto de administración del sitio Trebol Roses (proyecto Angular `admin-web`).

Panel administrativo de Trébol. Angular 21 (standalone) + Angular Material + Tailwind CSS 4, con arquitectura hexagonal. Consume la API de `../backend`.

## Comandos

```bash
npm start              # ng serve → http://localhost:4201 (usa environment.development.ts)
npm test               # tests unitarios (Vitest)
npm run check:arch     # verifica la regla de dependencias de la arquitectura
npm run validate       # check:arch + tests + build de producción (correr antes de subir cambios)
npm run build          # build de producción → dist/admin-web
```

> Usa el puerto **4201** para no chocar con `trebol-web` (4200). Agrega `http://localhost:4201` a `CORS_ORIGINS` en `backend/.env`.

> **Acceso directo (temporal, solo desarrollo):** con `devAuthBypass: true` en `environment.development.ts` y `AUTH_DEV_BYPASS=true` en `backend/.env`, el panel entra sin login con todos los permisos. Para volver al login, pon ambos en `false`. El build de producción siempre exige login y el backend no arranca con el bypass en `NODE_ENV=production`.

## Arquitectura

Misma convención que `../backend` y `../trebol-web`: cada módulo tiene `domain / application / infrastructure`, más `presentation` para la UI.

```
src/
├── environments/                 # apiUrl, useMocks (alias @env/*)
└── app/
    ├── core/                     # piezas de la app (una sola instancia)
    │   ├── config/               # API_BASE_URL, ajustes visuales (tema, sidebar)
    │   ├── layout/               # full (sidebar + header), blank (login)
    │   ├── navigation/           # menú lateral (menu-items.ts), NavService
    │   └── services/             # AppSettingsService
    ├── shared/
    │   ├── domain/               # DomainError y piezas de dominio compartidas
    │   └── ui/                   # MaterialModule y componentes genéricos
    └── modules/
        ├── dashboard/            # página de inicio (widgets del template)
        ├── auth/                 # login, sesión, refresh automático del token, guards
        ├── products/             # "Catálogo › Productos": nombre, fotos (1 a 8), estado y variaciones (colores, longitudes, cajas)
        ├── product-options/      # "Catálogo › Colores / Longitudes / Cajas": las opciones de las variaciones
        ├── quote-requests/       # "Ventas › Cotizaciones": buzón de solicitudes del formulario "Get your quote" (filtro por estado, detalle, cambio de estado y borrado)
        ├── site-content/         # "Sitio web › Home": hero (slides del carrusel), product lines (título, descripción y 4 tarjetas), Our Origin, certificaciones y How to buy
        ├── showcase/             # catálogo de componentes del template, solo referencia
        └── <modulo>/
            ├── domain/
            │   ├── models/       # entidades con sus reglas
            │   └── ports/        # contratos (clases abstractas = tokens DI)
            ├── application/
            │   └── use-cases/    # orquestan dominio + puertos (TS puro)
            ├── infrastructure/
            │   ├── adapters/     # implementaciones: HTTP, en memoria…
            │   └── <modulo>.providers.ts   # composition root: puerto → adaptador
            ├── presentation/     # páginas y componentes Angular
            └── <modulo>.routes.ts          # rutas del módulo + registro de sus providers
```

### Regla de dependencias

```
presentation ──► application ──► domain ◄── infrastructure
```

- `domain` y `application` **no importan Angular, RxJS, `core` ni `environment`**. Se testean con `new`.
- Los puertos son `abstract class` para servir como token de inyección.
- `presentation` solo habla con los casos de uso, nunca con adaptadores.
- Un módulo no entra en `infrastructure` ni `presentation` de otro módulo.
- `core` y `shared` no dependen de `modules`.

`npm run check:arch` (`scripts/check-architecture.mjs`) revisa estas reglas en cada import y falla si alguna se rompe.

### Agregar un módulo nuevo (ej. usuarios)

1. `modules/users/domain/{models,ports}`: entidad `User` y puerto `UserRepository`.
2. `application/use-cases/list-users.use-case.ts`: recibe el puerto por constructor.
3. `infrastructure/adapters/http-user.repository.ts` (inyecta `HttpClient` y `API_BASE_URL`) + `infrastructure/users.providers.ts`.
4. `presentation/pages/...` y `users.routes.ts` con `providers: [provideUsers()]`.
5. Montar la ruta en `app.routes.ts` y añadir la entrada en `core/navigation/menu-items.ts`.

Alias de import: `@core/*`, `@shared/*`, `@modules/*`, `@env/*`.
