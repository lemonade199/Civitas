# Civitas — Civic Integrity & Transparency System

Platform digital untuk menyampaikan laporan permasalahan publik, memantau proses penanganan instansi melalui Service Level Agreement (SLA), dashboard transparansi publik, serta audit trail berbasis hash SHA-256.

## Tech Stack

- **Framework:** Next.js 16 (App Router)
- **UI & Styling:** React 19, TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend & Auth:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Package Manager:** pnpm

## Instalasi

Pastikan Node.js (>= 20) dan `pnpm` sudah terpasang (dapat diaktifkan via `corepack enable pnpm`).

```bash
pnpm install
```

## Environment Variables

Salin `.env.example` menjadi `.env.local` dan isi kredensial project Supabase Anda:

```bash
cp .env.example .env.local
```

Variabel yang diperlukan:

- `NEXT_PUBLIC_SUPABASE_URL` — URL project Supabase Anda.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Publishable/anon key Supabase untuk akses client/server yang tunduk pada RLS.
- `SUPABASE_SERVICE_ROLE_KEY` — Service role key untuk operasi server-only yang membutuhkan hak akses admin. **Jangan pernah digunakan atau diekspos ke client-side.**
- `NEXT_PUBLIC_APP_URL` — Base URL aplikasi (default `http://localhost:3000`).

## Menjalankan Project

```bash
# Development server
pnpm dev

# Type checking
pnpm typecheck

# ESLint
pnpm lint

# Production build
pnpm build
pnpm start
```

## Struktur Folder

```text
src/
├── app/
│   ├── (public)/          # Landing, /report, /report/success, /track, /track/[code], /transparency
│   ├── (auth)/            # /login
│   ├── (officer)/         # /officer, /officer/tickets/[id]
│   ├── (admin)/           # /admin, /admin/tickets, /admin/agencies, /admin/users, /admin/audit-logs
│   ├── demo/              # /demo
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/                # Komponen fundamental shadcn/ui (Button, Input, Card, Badge, Dialog, Table)
│   └── shared/            # Komponen bersama lintas fitur
├── lib/
│   └── supabase/          # Konfigurasi client browser, server, admin (server-only), dan session helper
├── types/                 # Definisi TypeScript domain & database
└── hooks/                 # Custom React hooks (siap digunakan)
```

## Status Setup

**Sudah selesai:**
- Inisialisasi Next.js 16 (App Router), React 19, TypeScript strict mode, Tailwind CSS v4, dan ESLint.
- Fondasi seluruh route sesuai PRD (masih berupa placeholder minimal agar tim frontend dapat langsung mengerjakan UI).
- Fondasi UI: design tokens di `src/app/globals.css`, font `Plus Jakarta Sans` & `JetBrains Mono`, utilitas `cn`, `components.json`, dan komponen dasar (`Button`, `Input`, `Card`, `Badge`, `Dialog`, `Table`).
- Fondasi Supabase (`client.ts`, `server.ts`, `admin.ts`, `middleware.ts`, `env.ts`) dan `.env.example`.

**Masih membutuhkan konfigurasi lanjutan:**
- Pengisian kredensial Supabase nyata di `.env.local`.
- Pembuatan schema database, RLS policies, Storage bucket, dan seed data sesuai PRD.
- Implementasi UI halaman dan fitur bisnis oleh tim frontend & backend.
