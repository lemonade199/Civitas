<div align="center">

<img src="public/logo-civitas.png" alt="Logo Civitas" width="96" height="96" />

# CIVITAS

### Laporan warga yang tidak bisa diabaikan.

Platform pengaduan publik dan tata kelola layanan masyarakat dengan **klasifikasi otomatis (Smart Triage)**, **SLA countdown yang terbuka untuk umum**, serta **riwayat berantai SHA-256** yang dapat diverifikasi oleh siapa pun.

<br>

[![Live Deployment](https://img.shields.io/badge/Live_App-civitas--opal--iota.vercel.app-14213D?style=for-the-badge&labelColor=FCA311)](https://civitas-opal-iota.vercel.app)
![Techcomfest 2027](https://img.shields.io/badge/Techcomfest-2027-14213D?style=for-the-badge&labelColor=000000)
![Sub-Tema](https://img.shields.io/badge/Sub--Tema_1-Smart_Governance-FCA311?style=for-the-badge&labelColor=14213D)
![SDG 16](https://img.shields.io/badge/SDG-16-14213D?style=for-the-badge&labelColor=FCA311)

<br>

![Next.js](https://img.shields.io/badge/Next.js_16-14213D?style=flat-square&logo=nextdotjs&logoColor=FCA311)
![React](https://img.shields.io/badge/React_19-14213D?style=flat-square&logo=react&logoColor=FCA311)
![Vite](https://img.shields.io/badge/Vite-14213D?style=flat-square&logo=vite&logoColor=FCA311)
![TypeScript](https://img.shields.io/badge/TypeScript-14213D?style=flat-square&logo=typescript&logoColor=FCA311)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-14213D?style=flat-square&logo=tailwindcss&logoColor=FCA311)
![Supabase](https://img.shields.io/badge/Supabase-14213D?style=flat-square&logo=supabase&logoColor=FCA311)
![Vercel](https://img.shields.io/badge/Vercel-14213D?style=flat-square&logo=vercel&logoColor=FCA311)

</div>

---

## Tentang Project

### Masalah
Kabel listrik putus, jalan berlubang, lampu jalan mati, atau sampah menumpuk sering kali sudah dilaporkan warga, tetapi tidak jelas tindak lanjutnya.

| Yang sering terjadi | Akibatnya |
| --- | --- |
| Tidak ada tenggat penanganan yang jelas | Laporan darurat menunggu sama lama dengan laporan biasa |
| Laporan dilempar antarinstansi | Tidak ada penanggung jawab yang akuntabel |
| Warga tidak tahu progres laporannya | Kepercayaan publik terhadap layanan pemerintah menurun |
| Riwayat penanganan dapat diubah tanpa jejak | Keterlambatan dan manipulasi status mudah disembunyikan |

### Solusi Civitas
**Civitas** mengubah setiap laporan warga menjadi **tiket terstruktur** yang memiliki kategori, instansi penanggung jawab, skor urgensi, tenggat SLA yang berjalan secara terbuka, dan rantai audit kriptografis **SHA-256** sehingga seluruh riwayat penanganan dapat dipantau serta diverifikasi oleh publik.

---

## Fitur Utama

### 1. Pelaporan Warga Tanpa Login & Anti-Spam
- Warga dapat melapor secara langsung maupun anonim tanpa harus membuat akun.
- Mengisi judul, deskripsi, kategori/lokasi (kelurahan/RT), dan mengunggah bukti pendukung (JPG/PNG/WebP/PDF) yang tervalidasi tipe dan ukurannya.
- Dilindungi **Google reCAPTCHA v2** dan **rate limiting** terdistribusi untuk mencegah spam, serta **idempotency** untuk mencegah duplikasi tiket saat pengiriman ulang.
- Setiap laporan menghasilkan kode pelacakan unik berformat `CIV-YYYY-XXXXXX` (mis. `CIV-2026-ABC234`).

### 2. Smart Triage Berbasis Aturan (*Explainable*)
- Mesin kata kunci dan aturan prioritas secara otomatis menentukan kategori, instansi tujuan, skor urgensi (`0–100`), prioritas (`LOW`, `MEDIUM`, `HIGH`, `EMERGENCY`), dan target SLA.
- Setiap hasil klasifikasi disertai alasan yang transparan dan dapat disimulasikan atau disesuaikan oleh Administrator.

### 3. Pelacakan Publik (`/track/[code]`) & Dukungan Warga
- Publik dapat melacak status tiket, timeline penanganan, catatan publik petugas, bukti tindak lanjut, serta **SLA countdown** secara real-time.
- Warga dapat memberikan dukungan (*upvote*) pada laporan yang sama dengan proteksi deduplikasi per perangkat/sidik jari.
- Tersedia tombol **Verifikasi Integritas (SHA-256)** langsung pada halaman pelacakan tiket.

### 4. Portal Petugas Instansi (`/officer` & `/#/officer`)
- Petugas hanya dapat mengakses dan menindaklanjuti tiket milik instansinya (**strict agency isolation**).
- Alur kerja terstruktur: menerima tiket (`NEW` → `ACCEPTED` → `IN_PROGRESS`), menambahkan catatan publik/internal, mengunggah bukti penyelesaian, atau mengalihkan instansi (`transfer`) **tanpa me-reset target SLA**.

### 5. Portal Administrator (`/admin` & `/#/admin`)
- Memantau seluruh tiket lintas instansi, koreksi klasifikasi dan SLA, serta menjalankan eskalasi SLA otomatis maupun manual.
- Mengelola aturan *Smart Triage* (termasuk simulator aturan), daftar instansi, akun staf (`ADMIN`/`OFFICER`), dan pengaturan sistem.
- Audit log terpusat di `/admin/audit-logs` untuk verifikasi integritas per tiket maupun seluruh sistem.

### 6. Dashboard Transparansi Publik (`/transparency` & `/#/transparency`)
- Menyajikan metrik agregat: total laporan, tingkat penyelesaian, waktu respons rata-rata, tren 7 hari (WIB), dan perbandingan kinerja antarinstansi tanpa membuka data pribadi (PII) pelapor.

### 7. Audit Log Berantai SHA-256 & Mode Demo (`/demo`)
- Setiap perubahan status, catatan, bukti, dan pengalihan dicatat ke `audit_logs` dengan `prev_hash` dan `hash` berantai SHA-256 untuk mendeteksi manipulasi data.
- Portal simulasi terisolasi `/demo` menyediakan 35 tiket contoh lintas 5 instansi, pengalih peran (*Warga*, *Petugas*, *Administrator*), dan skenario uji deteksi manipulasi (`DEMO-2026-014`). Mode demo nonaktif otomatis di produksi kecuali `ENABLE_DEMO_MODE=true`.

---

## Akun Demo (Uji Coba & Penjurian)

Untuk mencoba portal staf (`/login`), tersedia akun demo berikut dengan password standar **`civitas123`**:

| Nama | Email | Peran / Instansi | Password |
| --- | --- | --- | --- |
| Nadia Kusuma | `nadia.admin@civitas.go.id` | `ADMIN` (Kepala Pengawas Sistem) | `civitas123` |
| Bagas Pratama | `bagas.admin@civitas.go.id` | `ADMIN` (Auditor Integritas & SLA) | `civitas123` |
| Rizky Darmawan | `rizky.dishub@civitas.go.id` | `OFFICER` — Dinas Perhubungan (`DISHUB`) | `civitas123` |
| Siti Rahmawati | `siti.dpu@civitas.go.id` | `OFFICER` — Dinas Pekerjaan Umum (`DPU`) | `civitas123` |
| Hendri Wijaya | `hendri.dlh@civitas.go.id` | `OFFICER` — Dinas Lingkungan Hidup (`DLH`) | `civitas123` |
| Dewi Lestari | `dewi.satpol@civitas.go.id` | `OFFICER` — Satpol PP (`SATPOL`) | `civitas123` |
| Arif Budiman | `arif.dinsos@civitas.go.id` | `OFFICER` — Dinas Sosial (`DINSOS`) | `civitas123` |

> **Catatan:** Pelaporan warga (`/report`) dan pelacakan tiket (`/track`) tidak memerlukan login. Akun dan password demo di atas khusus digunakan untuk simulasi dan penjurian **Techcomfest 2027** — wajib diganti atau dinonaktifkan jika aplikasi digunakan untuk layanan produksi nyata.

---

## Arsitektur & Struktur Repository

Civitas menggabungkan **Next.js App Router** (API routes, Server Actions, SSR, security proxy/middleware, portal `/officer`, `/admin`, `/track`, `/transparency`, `/demo`) dengan antarmuka **Vite + React** (`fe-civitas`) yang dibuild ke `public/fe/` dan dilayani melalui integrasi `/api/fe/**`.

```text
c:\Civitas
├── src/
│   ├── app/                  # Halaman App Router & API endpoints (/api/reports, /api/officer, /api/admin, /api/fe, /api/cron, /api/health)
│   ├── components/           # Komponen UI shared, portal Officer/Admin, tracking, dan landing
│   └── lib/                  # Adapter Supabase, engine Smart Triage, SHA-256 audit, rate limit, reCAPTCHA, validasi Zod
├── fe-civitas/               # Aplikasi frontend Vite + React (dibuild ke public/fe/ saat predev/prebuild)
├── supabase/
│   ├── migrations/           # 18 migrasi SQL (skema, RLS, atomic RPCs, audit hardening, rate limits, privileges)
│   └── seed.sql              # Data awal 5 instansi, triage_rules, dan system_settings
├── scripts/                  # Skrip verifikasi RBAC, sprint contracts, HTTP contracts, live Supabase, & auth E2E
├── public/                   # Aset statis, logo/favicon Civitas, dan hasil build fe-civitas (public/fe/)
├── next.config.ts            # Security headers (CSP, HSTS, X-Frame-Options) & Cache-Control API
└── vercel.json               # Konfigurasi jadwal Cron eskalasi SLA (/api/cron/escalate)
```

---

## Keamanan & Integritas Data

- **Row Level Security (RLS) & Atomic RPCs:** Akses tabel Supabase dikunci dengan RLS dan operasi sensitif dijalankan melalui fungsi Postgres atomik (`SECURITY DEFINER`) serta pencabutan hak tulis langsung untuk peran `authenticated`.
- **RBAC & Isolasi Instansi:** Verifikasi peran (`ADMIN`/`OFFICER`) dan pencocokan instansi dilakukan di sisi server pada setiap endpoint dan Server Action.
- **Proteksi Anti-Spam & Abuse:** Google reCAPTCHA v2 pada halaman login dan konfirmasi pengiriman laporan, validasi `Origin`/CSRF, serta *distributed rate limiting* di database.
- **Redaksi PII & Privasi:** Kontak pelapor (`reporterContact`) dan catatan internal (`internalNote`) tidak pernah diekspos ke endpoint publik.
- **Security Headers Ketat:** `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, serta `Cache-Control: no-store` untuk endpoint API sensitif.

---

## Tech Stack

- **Full-Stack Framework:** Next.js 16 (App Router, Turbopack)
- **Frontend:** React 19, Vite 8, TypeScript 5, Tailwind CSS v4, Lucide Icons, Radix UI
- **Validasi:** Zod, React Hook Form
- **Backend, Database & Auth:** Supabase (PostgreSQL, Supabase Auth, Storage, RLS)
- **Keamanan & Anti-Spam:** SHA-256 Hash Chain, Google reCAPTCHA v2
- **Package Manager & Hosting:** pnpm, Vercel

---

## Setup Pengembangan Lokal

### 1. Prasyarat
- Node.js 20+
- `pnpm`
- Project **Supabase** aktif (beserta URL, Anon Key, dan Service Role Key)
- Key **Google reCAPTCHA v2** (opsional saat development lokal; wajib di produksi bila ingin mengaktifkan verifikasi captcha)

### 2. Instalasi & Environment Variables

```bash
pnpm install
```

Salin `.env.example` menjadi `.env.local`, lalu isi variabel berikut sesuai konfigurasi project Anda:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL` (mis. `http://localhost:3000` saat lokal)
- `SUPPORT_FINGERPRINT_SECRET` (string acak minimal 32 karakter)
- `CRON_SECRET` (string acak minimal 32 karakter)
- `TRUST_PROXY` (`false` untuk lokal/Vercel; `true` bila di-host di belakang reverse proxy non-Vercel)
- `ENABLE_DEMO_MODE` (`false` di produksi nyata; `true` hanya untuk deployment demo)
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY`
- `RECAPTCHA_SECRET_KEY`

### 3. Setup Database & Auth Supabase

Jalankan seluruh migrasi pada folder `supabase/migrations/` secara berurutan (melalui **Supabase CLI** `npx supabase db push` atau **Supabase SQL Editor**):

1. `202612030001_sprint1_schema_rls.sql`
2. `202612030002_sprint2_hardening.sql`
3. `202612040003_sprint2_rls_followup.sql`
4. `202612040004_sprint3_officer_rpcs.sql`
5. `202612040005_sprint3_hardening.sql`
6. `202612040006_sprint4_admin_sla_escalation.sql`
7. `202612050007_audit_security_hardening.sql`
8. `202612050008_rate_limits_pruning.sql`
9. `202612050009_revoke_user_sessions.sql`
10. `202612050010_protect_last_active_admin.sql`
11. `202612050011_report_idempotency.sql`
12. `202612050012_evidence_limit_atomic.sql`
13. `202612080013_grant_table_privileges.sql`
14. `202612100014_biometric_and_notifications.sql`
15. `202612120014_revoke_direct_authenticated_writes.sql`
16. `202612120015_admin_update_agency_atomic.sql`
17. `202612120016_revoke_sessions_privilege_signal.sql`
18. `202612120017_evidence_size_cap_and_profile_agency_check.sql`

Setelah seluruh migrasi selesai:
- Jalankan `supabase/seed.sql` untuk mengisi 5 instansi awal, aturan *Smart Triage*, dan pengaturan sistem.
- Buat akun staf di **Supabase Authentication → Users**, lalu daftarkan profil `ADMIN` / `OFFICER` ke tabel `public.profiles` sesuai petunjuk pada bagian bawah `supabase/seed.sql`.

### 4. Perintah yang Tersedia

```bash
pnpm dev            # Jalankan server development (otomatis build fe-civitas via predev)
pnpm build          # Build produksi (fe-civitas + Next.js)
pnpm start          # Jalankan hasil build produksi
pnpm typecheck      # Pemeriksaan tipe TypeScript
pnpm lint           # Pemeriksaan ESLint
pnpm test           # Unit & contract checks (RBAC, Sprint 2-6, security hardening)
pnpm test:http      # Automated HTTP contract checks terhadap next start (setelah pnpm build)
pnpm test:live      # Pengujian live DB/RLS/Storage Supabase (memerlukan .env.local)
pnpm test:auth-e2e  # Pengujian autentikasi end-to-end
```

---

## Deployment ke Vercel

1. Pastikan seluruh 18 migrasi Supabase (`0001` s.d. `0017`) dan `supabase/seed.sql` sudah diterapkan di project Supabase produksi.
2. Tambahkan seluruh Environment Variables pada pengaturan project Vercel (lihat daftar pada bagian [Setup Pengembangan Lokal](#2-instalasi--environment-variables)), termasuk `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` dan `RECAPTCHA_SECRET_KEY`.
3. `vercel.json` menjadwalkan cron eskalasi SLA otomatis pada `/api/cron/escalate` (dilindungi `CRON_SECRET`).
4. Gunakan endpoint `/api/health` untuk memverifikasi status kesehatan aplikasi dan kelengkapan konfigurasi setelah deployment.
