# Clothing Admin Panel (`clothing-superadmin-panel`)

Super admin for clothing only: every clothing store, nothing for salons.

- **Overview**: clothing analytics across all stores. Includes try-ons, sessions, engagement, daily (Men/Women), monthly trend, peak hours, day of week, top garments and categories, store leaderboard, store growth, cities and recent try-ons. Filter by date, store, city and Men/Women.
- **Stores**: create a store (new store code + password), edit, deactivate, and manage any store's catalogue, categories, bulk upload, customisation and settings.

Super admin shows the **same dashboard** at *Analytics → Clothing Stores* (`/analytics/clothing-stores`), from the same endpoint, so the numbers always match.

## Accounts

Super admin creates clothing admins at *Clothing Stores → Clothing Admins* (`/clothing-stores/admins`): username + password, turn access on/off, reset password.
Turning access off signs them out on their next request. Super admins can also sign in here.

**Trial / Paid.** Stores created here are always **Trial** accounts (the mirror stops after 100 try-ons). This panel shows each store's plan and usage but can't change it: only TMS super admin can convert a store to Paid. `lib/clothing-plan.ts` (`CAN_SET_PLAN`) is the one file that differs from super admin's copy.

## API (backend `ADMIN---DJANGO`, app `clothing_store`)

| | |
|---|---|
| Sign in | `POST /api/admin/clothing-auth/login/` → `{access_token, role}` (`clothing_admin` or `superadmin`) |
| Who am I | `GET /api/admin/clothing-auth/me/` |
| Analytics | `GET /api/admin/platform/clothing-stores/analytics/?date_range=&store_ids=&city=&gender=` |
| Filter options | `GET /api/admin/platform/clothing-stores/filter-options/` |
| Stores & catalogues | `/api/admin/platform/clothing-stores/…` (same endpoints super admin uses) |
| Accounts (super admin only) | `GET/POST /api/admin/platform/clothing-stores/admins/`, `PATCH/DELETE …/admins/<id>/` |

Clothing admins are Django users in the `clothing_admin` group (no extra tables). Permission: `admin_tms.permissions.IsClothingPlatformAdmin`.

## Shared code (copied — keep in sync)

- `features/clothing-dashboard/` ⇄ `tms-active/tms-superadmin-frontend/features/clothing-dashboard/`
- `features/store-console/` ⇄ `clothing-admin/features/store-console/` (and super admin's copy)

Change one, copy it to the others.

## Run

Uses the production API (`https://api.trymystyle.co.in/api`) by default. It needs the backend changes above deployed there.

```bash
npm install && npm run dev   # http://localhost:3040
```

English only, like super admin. Tokens are stored under their own keys (`access-clothing-admin`), so it can be open next to super admin in the same browser.
