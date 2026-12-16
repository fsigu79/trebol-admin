# trebol-admin

Admin project for the Trebol Roses site (Angular project `admin-web`).

Trébol admin panel. Angular 21 (standalone) + Angular Material + Tailwind CSS 4, with a hexagonal architecture. Consumes the `../backend` API.

## Commands

```bash
npm start              # ng serve → http://localhost:4201 (uses environment.development.ts)
npm test               # unit tests (Vitest)
npm run check:arch     # checks the architecture dependency rule
npm run validate       # check:arch + tests + production build (run before pushing changes)
npm run build          # production build → dist/admin-web
```

> Uses port **4201** to avoid clashing with `trebol-web` (4200). Add `http://localhost:4201` to `CORS_ORIGINS` in `backend/.env`.

> **Direct access (temporary, development only):** with `devAuthBypass: true` in `environment.development.ts` and `AUTH_DEV_BYPASS=true` in `backend/.env`, the panel opens without login and with every permission. To go back to the login, set both to `false`. The production build always requires login, and the backend won't start with the bypass when `NODE_ENV=production`.

## Architecture

Same convention as `../backend` and `../trebol-web`: each module has `domain / application / infrastructure`, plus `presentation` for the UI.

```
src/
├── environments/                 # apiUrl, useMocks (alias @env/*)
└── app/
    ├── core/                     # app-wide pieces (single instance)
    │   ├── config/               # API_BASE_URL, visual settings (theme, sidebar)
    │   ├── layout/               # full (sidebar + header), blank (login)
    │   ├── navigation/           # side menu (menu-items.ts), NavService
    │   └── services/             # AppSettingsService
    ├── shared/
    │   ├── domain/               # DomainError and shared domain pieces
    │   └── ui/                   # MaterialModule and generic components
    └── modules/
        ├── dashboard/            # home page (template widgets)
        ├── auth/                 # login, session, automatic token refresh, guards
        ├── products/             # "Catalog › Products": name, photos (1 to 8), status and variations (colors, stem lengths, boxes)
        ├── product-options/      # "Catalog › Colors / Stem lengths / Box types": the options for the variations
        ├── quote-requests/       # "Sales › Quotes": inbox of requests from the "Get your quote" form (filter by status, detail, status change and deletion)
        ├── site-content/         # "Website › Home": hero (carousel slides), product lines (title, description and 4 cards), Our Origin, certifications and How to buy
        └── <module>/
            ├── domain/
            │   ├── models/       # entities with their rules
            │   └── ports/        # contracts (abstract classes = DI tokens)
            ├── application/
            │   └── use-cases/    # orchestrate domain + ports (pure TS)
            ├── infrastructure/
            │   ├── adapters/     # implementations: HTTP, in-memory…
            │   └── <module>.providers.ts   # composition root: port → adapter
            ├── presentation/     # Angular pages and components
            └── <module>.routes.ts          # module routes + registration of its providers
```

### Dependency rule

```
presentation ──► application ──► domain ◄── infrastructure
```

- `domain` and `application` **don't import Angular, RxJS, `core` or `environment`**. They are tested with `new`.
- Ports are `abstract class` so they can serve as injection tokens.
- `presentation` only talks to use cases, never to adapters.
- A module doesn't reach into another module's `infrastructure` or `presentation`.
- `core` and `shared` don't depend on `modules`.

`npm run check:arch` (`scripts/check-architecture.mjs`) checks these rules on every import and fails if any is broken.

### Adding a new module (e.g. users)

1. `modules/users/domain/{models,ports}`: `User` entity and `UserRepository` port.
2. `application/use-cases/list-users.use-case.ts`: receives the port through the constructor.
3. `infrastructure/adapters/http-user.repository.ts` (injects `HttpClient` and `API_BASE_URL`) + `infrastructure/users.providers.ts`.
4. `presentation/pages/...` and `users.routes.ts` with `providers: [provideUsers()]`.
5. Mount the route in `app.routes.ts` and add the entry in `core/navigation/menu-items.ts`.

Import aliases: `@core/*`, `@shared/*`, `@modules/*`, `@env/*`.
