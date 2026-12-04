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

[**Buka Aplikasi**](#) &nbsp;·&nbsp; [**Video Demo**](#) &nbsp;·&nbsp; [**Cara Kerja**](#-cara-kerja) &nbsp;·&nbsp; [**Fitur**](#-fitur-utama)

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

<div align="center">

| 🎯 **Efisien** | ⏱️ **Akuntabel** | 🔐 **Transparan** |
| :---: | :---: | :---: |
| Prioritas dan instansi tujuan ditentukan otomatis | Tenggat SLA terlihat oleh semua orang | Riwayat berantai SHA-256 dengan tombol verifikasi |

</div>

---

## Fitur Utama

### 1. Pelaporan tanpa hambatan
Warga melapor tanpa login. Isi judul, deskripsi, lokasi (kelurahan/RT), foto opsional, dan boleh melapor secara anonim. Setiap laporan langsung mendapat kode pelacakan, misalnya `CVT-2K9F4A`.

### 2. Smart Triage berbasis aturan
Mesin kata kunci menentukan kategori, instansi, skor urgensi, dan prioritas, **lengkap dengan alasannya**. Tanpa model AI yang sulit dijelaskan, setiap keputusan bisa ditelusuri.

> **Laporan:** "Kabel listrik putus dan menjuntai ke jalan, banyak anak-anak lewat."
>
> | Kategori | Instansi | Skor | Prioritas | SLA |
> | --- | --- | :---: | :---: | :---: |
> | Listrik | PLN | 9 | **Darurat** | 4 jam |
>
> *Terdeteksi kata kunci: `listrik`, `kabel`, `kabel putus`, `menjuntai`, `anak-anak`*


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

Salin `.env.example` menjadi `.env.local` dan isi kredensial project Supabase Anda (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).

### Setup Database & Auth Supabase

1. Buka **Supabase SQL Editor** di dashboard project Anda.
2. Jalankan isi `supabase/migrations/202612030001_sprint1_schema_rls.sql`, `supabase/migrations/202612030002_sprint2_hardening.sql`, `supabase/migrations/202612040003_sprint2_rls_followup.sql`, `supabase/migrations/202612040004_sprint3_officer_rpcs.sql`, lalu `supabase/migrations/202612040005_sprint3_hardening.sql` secara berurutan untuk membuat tabel, relasi, index, trigger, bucket `ticket-evidence`, RLS policies, dan atomic RPCs.
3. Jalankan `supabase/seed.sql` untuk mengisi data awal 5 instansi, `triage_rules`, dan `system_settings`.
4. Buat user pertama di **Authentication → Users**, lalu masukkan baris `ADMIN` / `OFFICER` ke `public.profiles` sesuai petunjuk komentar di bagian bawah `supabase/seed.sql`.

### Menjalankan Project

```bash
pnpm dev        # Development server (http://localhost:3000)
pnpm typecheck  # TypeScript check
pnpm lint       # ESLint
pnpm build      # Production build
```

### Mockup Interaktif

Folder `mockup/` berisi prototipe UI/UX interaktif lengkap (semua role & alur PRD dengan mock data lokal). Jalankan dengan:

```bash
cd mockup
pnpm install
pnpm dev        # http://localhost:3001
```
