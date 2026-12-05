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
Prod: `production` branch'ga push → GitHub Actions build qilib serverga yuboradi; panel veb bilan bir manzilda `/admin/` ostida turadi
(build `base` = `/admin/`). Qo'llanma — backend reposidagi `DEPLOY.md`. Iloji bo'lsa backend `.env` da `ADMIN_ALLOWED_IPS` bilan cheklang.

`src/components`, `src/lib`, `src/api/http.ts`, `src/store/ui.tsx`, `src/styles.css` — veb ilovadan (`avtohisob-frontend`) nusxa.
