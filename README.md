# AvtoHisob — Admin panel

Super-admin uchun alohida veb ilova: salonlar (egasi akkaunti — telefon + PIN), obuna muddati, bloklash, xodimlar soni.
Backend: `avtohisob-backend` (`/api/v1/admin/*`, `.env` da `ADMIN_LOGIN`, `ADMIN_PASSWORD_HASH`, `ADMIN_JWT_SECRET`).

## Ishga tushirish
```bash
npm ci
cp .env.example .env      # BACKEND_URL=http://localhost:4000
npm run dev               # http://localhost:5191/admin
npm run dev:mock          # backendsiz sinov rejimi
```

## Tekshiruv va build
```bash
npm run typecheck && npm test && npm run build   # dist/
```
Prod: `VITE_API_URL=https://API_DOMAIN/api/v1 npm run build`, `dist/` ni statik server orqali bering
(barcha yo'llar → `index.html`). Admin domenini backend `.env` dagi `ALLOWED_ORIGINS` ga qo'shing;
iloji bo'lsa `ADMIN_ALLOWED_IPS` bilan cheklang.

`src/components`, `src/lib`, `src/api/http.ts`, `src/store/ui.tsx`, `src/styles.css` — veb ilovadan (`avtohisob-frontend`) nusxa.
