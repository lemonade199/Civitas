<div align="center">

# CIVITAS

### Laporan warga yang tidak bisa diabaikan.

Platform pengaduan publik dengan **klasifikasi otomatis**, **SLA countdown yang terbuka untuk umum**,<br>
dan **riwayat berantai SHA-256** yang bisa diverifikasi siapa pun.

<br>

![Techcomfest 2027](https://img.shields.io/badge/Techcomfest-2027-14213D?style=for-the-badge&labelColor=000000)
![Sub-Tema](https://img.shields.io/badge/Sub--Tema_1-Smart_Governance-FCA311?style=for-the-badge&labelColor=14213D)
![SDG 16](https://img.shields.io/badge/SDG-16-14213D?style=for-the-badge&labelColor=FCA311)

![React](https://img.shields.io/badge/React-14213D?style=flat-square&logo=react&logoColor=FCA311)
![TypeScript](https://img.shields.io/badge/TypeScript-14213D?style=flat-square&logo=typescript&logoColor=FCA311)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-14213D?style=flat-square&logo=tailwindcss&logoColor=FCA311)
![Supabase](https://img.shields.io/badge/Supabase-14213D?style=flat-square&logo=supabase&logoColor=FCA311)
![Vercel](https://img.shields.io/badge/Vercel-14213D?style=flat-square&logo=vercel&logoColor=FCA311)

</div>

<br>

---

## Masalah

Kabel listrik putus, jalan berlubang, sampah menumpuk. Warga sudah melapor, lalu laporan itu menghilang.

| Yang terjadi sekarang | Akibatnya |
| --- | --- |
| Tidak ada tenggat penanganan yang jelas | Laporan darurat menunggu sama lama dengan laporan biasa |
| Laporan dilempar dari satu instansi ke instansi lain | Tidak ada yang bertanggung jawab |
| Warga tidak tahu laporannya sampai di mana | Kepercayaan pada layanan publik turun |
| Riwayat penanganan bisa diubah tanpa jejak | Keterlambatan mudah disembunyikan |

## Solusi

Civitas mengubah setiap laporan menjadi **tiket terstruktur** yang punya prioritas, tenggat, penanggung jawab, dan riwayat yang tidak bisa dimanipulasi. Semuanya dapat dipantau publik.

---

## Fitur Utama

### 1. Pelaporan tanpa hambatan
Warga melapor tanpa login. Isi judul, deskripsi, lokasi (kelurahan/RT), foto opsional, dan boleh melapor secara anonim. Setiap laporan langsung mendapat kode pelacakan dengan format `CIV-YYYY-XXXXXX` (mis. `CIV-2026-ABC234`).

### 2. Smart Triage berbasis aturan
Mesin kata kunci menentukan kategori, instansi, skor urgensi (0–100), dan prioritas, **lengkap dengan alasannya**. Tanpa model AI yang sulit dijelaskan, setiap keputusan bisa ditelusuri.

### 3. Pelacakan Publik & Alur Petugas / Admin
Warga dapat melacak status, SLA, dan catatan publik pada `/track/[code]`, petugas mengelola tiket instansinya di `/officer`, dan administrator memantau SLA lintas instansi, eskalasi otomatis, instansi, staf, aturan klasifikasi, serta pengaturan sistem di `/admin`.

---

## Setup Pengembangan Lokal

### Tech Stack
- **Framework:** Next.js 16 (App Router)
- **UI & Styling:** React 19, TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend & Auth:** Supabase (PostgreSQL, Auth, Storage, Row Level Security)
- **Package Manager:** pnpm

### Instalasi

```bash
pnpm install
```

Salin `.env.example` menjadi `.env.local` dan isi kredensial project Supabase Anda (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPPORT_FINGERPRINT_SECRET`, dan `CRON_SECRET`).

### Setup Database & Auth Supabase

1. Buka **Supabase SQL Editor** di dashboard project Anda.
2. Jalankan migrasi berikut secara berurutan:
   - `supabase/migrations/202612030001_sprint1_schema_rls.sql`
   - `supabase/migrations/202612030002_sprint2_hardening.sql`
   - `supabase/migrations/202612040003_sprint2_rls_followup.sql`
   - `supabase/migrations/202612040004_sprint3_officer_rpcs.sql`
   - `supabase/migrations/202612040005_sprint3_hardening.sql`
   - `supabase/migrations/202612040006_sprint4_admin_sla_escalation.sql`
3. Jalankan `supabase/seed.sql` untuk mengisi data awal 5 instansi, `triage_rules`, dan `system_settings`.
4. Buat user pertama di **Authentication → Users**, lalu masukkan baris `ADMIN` / `OFFICER` ke `public.profiles` sesuai petunjuk komentar di bagian bawah `supabase/seed.sql`.

### Menjalankan Project

```bash
pnpm dev        # Development server (http://localhost:3000)
pnpm test       # Unit & contract checks
pnpm typecheck  # TypeScript check
pnpm lint       # ESLint
pnpm build      # Production build
```
