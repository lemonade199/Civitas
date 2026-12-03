                                                                            **CIVITAS**

**Civic Integrity & Transparency System**

**PRODUCT REQUIREMENTS DOCUMENT (PRD)**

*Building Transparency, Empowering Citizens*

Product specification • MVP scope • Technical architecture • Database design

# 1. Project Overview

## 1.1 Product Description

Civitas merupakan platform digital untuk membantu masyarakat menyampaikan laporan permasalahan publik dan memantau proses penanganannya secara transparan. Sistem menyediakan klasifikasi laporan otomatis, pengelolaan aduan oleh instansi, pemantauan Service Level Agreement (SLA), dashboard kinerja publik, serta audit trail berbasis hash SHA-256 untuk memeriksa integritas riwayat.

## 1.2 Problem Statement

- Masyarakat kesulitan mengetahui apakah laporan telah ditangani.

- Proses pengaduan kurang transparan dan sulit dipantau.

- Laporan dapat dialihkan antarinstansi tanpa kejelasan tanggung jawab.

- Belum ada standar waktu penanganan yang dapat dipantau publik.

- Masyarakat kesulitan menilai performa instansi berdasarkan data.

- Riwayat laporan membutuhkan mekanisme pemeriksaan integritas.

## 1.3 Goals

- Mempermudah masyarakat melaporkan permasalahan publik.

- Memastikan setiap laporan memiliki status dan penanggung jawab.

- Mengukur waktu penanganan melalui SLA.

- Meningkatkan transparansi kinerja instansi.

- Menyediakan riwayat penanganan yang integritasnya dapat diverifikasi.

- Mengurangi laporan terlambat, terabaikan, atau berulang kali dialihkan.

# 2. Target Users & Roles

| **Role**          | **Description**    | **Access / Needs**                                                                                   |
|-------------------|--------------------|------------------------------------------------------------------------------------------------------|
| Citizen / Warga   | Masyarakat pelapor | Membuat aduan, mengirim bukti, melacak laporan, mendukung laporan serupa.                            |
| Officer / Petugas | Petugas instansi   | Mengelola laporan instansi, mengubah status, memberi catatan, mengunggah bukti, mengalihkan laporan. |
| Admin             | Pengelola platform | Mengelola instansi, petugas, seluruh laporan, eskalasi, dan pengawasan.                              |

# 3. Technology Stack

| **Layer**        | **Technology**          | **Purpose**                                         |
|------------------|-------------------------|-----------------------------------------------------|
| Primary language | TypeScript              | Typed language for application logic.               |
| Framework        | Next.js 16 (App Router) | Full-stack web app, routing, server-side functions. |
| UI               | React 19                | Interface and component rendering.                  |
| Styling          | Tailwind CSS            | Responsive styling.                                 |
| Components       | shadcn/ui               | Reusable accessible UI.                             |
| Database         | Supabase PostgreSQL     | Relational database.                                |
| Authentication   | Supabase Auth           | Officer/admin authentication.                       |
| Authorization    | Supabase RLS            | Database-level access control.                      |
| Storage          | Supabase Storage        | Evidence images/files.                              |
| Charts           | Recharts                | Public analytics and trends.                        |
| Forms            | React Hook Form + Zod   | Form state and validation.                          |
| Tables           | TanStack Table          | Ticket listing, sorting, filtering.                 |
| Deployment       | Vercel                  | Application hosting.                                |
| Version control  | Git + GitHub            | Source control and collaboration.                   |
| Package manager  | pnpm (recommended)      | Dependency management.                              |

Backend logic berada dalam TypeScript melalui Next.js Route Handlers dan Server Actions, dengan Supabase sebagai backend service. Supabase Edge Functions dapat digunakan untuk proses terjadwal atau background logic yang sesuai. Hindari menaruh service-role key di sisi client.

# 4. Functional Requirements

## FR-01 — Citizen Reporting

Warga dapat mengirim laporan tanpa login. Form mencakup judul, deskripsi, kategori, lokasi teks (kelurahan/RT/RW), foto opsional, nama/kontak opsional, dan pilihan anonim. Input divalidasi, upload dibatasi tipe/ukuran, endpoint publik diberi rate limiting, dan sistem menghasilkan tracking code setelah laporan berhasil.

Output: kode tiket, kategori, prioritas, instansi tujuan, dan link tracking.

## FR-02 — Smart Triage / Automatic Classification

Rule-based keyword matching mengisi kategori, instansi tujuan, skor urgensi, prioritas, SLA, keyword terdeteksi, serta alasan klasifikasi. Jika tidak ada rule yang cocok, gunakan kategori Lainnya dan prioritas default. Admin dapat mengelola rules; koreksi klasifikasi oleh petugas/admin dicatat.

Contoh: “kabel putus” → kategori kelistrikan, instansi terkait, prioritas darurat, alasan berupa keyword yang cocok.

## FR-03 — Ticket Management & Tracking

Setiap laporan memiliki ID dan tracking code unik. Warga dapat melacak tanpa login, melihat status, instansi, timeline, SLA, jumlah pengalihan, catatan publik, dan bukti penyelesaian yang diizinkan. Perangkat pelapor dapat menyimpan daftar kode tracking yang pernah dikirim secara lokal (`localStorage`) untuk memudahkan akses ulang tanpa akun. Data pribadi serta catatan internal tidak ditampilkan. Laporan ditolak harus memiliki alasan; laporan selesai harus memiliki catatan penyelesaian.

## FR-04 — SLA Monitoring

Countdown dihitung dari waktu laporan dan konfigurasi SLA. Hijau untuk 0–74% waktu terpakai; kuning 75–99%; merah ≥100% dan belum selesai. SLA tidak di-reset ketika tiket dialihkan. Keterlambatan tetap tercatat setelah tiket selesai. Perubahan SLA hanya admin dan wajib memiliki alasan.

## FR-05 — Officer Dashboard

Petugas melihat inbox tiket instansinya, filter status/kategori/prioritas/SLA, sorting urgensi dan sisa waktu, detail laporan, menerima laporan, mengubah status, menambahkan catatan, mengunggah bukti, dan mengalihkan laporan. Pengalihan wajib berisi alasan, mencatat asal/tujuan, menambah transfer count, dan tidak mereset SLA.

## FR-06 — Public Transparency Dashboard

Dashboard publik menampilkan total laporan, selesai, diproses, terbuka, terlambat, persentase tepat waktu, rata-rata waktu respons/penyelesaian, transfer count, tren laporan, kategori, dan perbandingan instansi. Data berasal dari database, dapat difilter tanggal, dan tidak mengungkap identitas pelapor. Statistik harus menggunakan definisi konsisten.

## FR-07 — Cryptographic Audit Trail (SHA-256)

Event penting dicatat dalam hash chain: ticket created, received, status changed, note added, transferred, classification changed, evidence added, completed, rejected, SLA changed, escalated. Audit event berisi ID, ticket ID, sequence, type, actor, timestamp, payload, previous hash, current hash. Hash payload dibuat dari data canonical yang konsisten. Tombol Verifikasi Integritas memeriksa chain dan menunjukkan event yang gagal.

## FR-08 — Automatic Escalation

Proses berkala memeriksa tiket aktif. Jika SLA terlewati, tiket ditandai escalated, masuk panel admin, diberi label terlambat pada tracking publik, dan event eskalasi dicatat. Eskalasi idempotent agar scheduler tidak membuat event berulang.

## FR-09 — Duplicate Report Detection

Laporan dibandingkan berdasarkan kemiripan kata, kategori, lokasi, dan status tiket aktif. Sistem menyarankan laporan serupa; warga dapat memilih mendukung tiket yang sudah ada. Support count dapat menjadi faktor urgensi. Penggabungan tidak dilakukan otomatis. MVP menggunakan text normalization/keyword overlap tanpa embedding atau vector database.

## FR-10 — RBAC & Demo Mode

Citizen dapat membuat laporan dan tracking; Officer mengakses laporan instansi; Admin mengelola seluruh data dan konfigurasi. Demo mode menyediakan role switcher dan dataset simulasi, terisolasi dari production. Demo mode bukan bypass auth di production.

# 5. Ticket Status & Priority

| **Status**             | **Meaning**                                        |
|------------------------|----------------------------------------------------|
| NEW / BARU             | Laporan baru masuk.                                |
| ACCEPTED / DITERIMA    | Laporan telah diterima instansi.                   |
| IN_PROGRESS / DIPROSES | Penanganan sedang berlangsung.                     |
| COMPLETED / SELESAI    | Laporan telah diselesaikan.                        |
| REJECTED / DITOLAK     | Laporan tidak dapat ditindaklanjuti; alasan wajib. |

| **Priority**        | **Example SLA (prototype)** |
|---------------------|-----------------------------|
| Emergency / Darurat | 4 hours                     |
| High / Tinggi       | 24 hours                    |
| Medium / Sedang     | 3 days                      |
| Low / Rendah        | 7 days                      |

SLA durations are configurable examples. The product must define calendar time vs business hours for the demo and apply the same rules consistently.

# 6. Sitemap & Routes

| **Page**               | **Route**               | **Access**       |
|------------------------|-------------------------|------------------|
| Landing                | /                       | Public           |
| Create Report          | /report                 | Public           |
| Report Success         | /report/success         | Public           |
| Ticket Search          | /track                  | Public           |
| Ticket Tracking Detail | /track/\[code\]         | Public           |
| Transparency Dashboard | /transparency           | Public           |
| Login                  | /login                  | Officer/Admin    |
| Officer Dashboard      | /officer                | Officer          |
| Officer Tickets        | /officer/tickets        | Officer          |
| Officer Ticket Detail  | /officer/tickets/\[id\] | Officer          |
| Officer Profile        | /officer/profile        | Officer          |
| Admin Dashboard        | /admin                  | Admin            |
| Admin Tickets          | /admin/tickets          | Admin            |
| SLA Monitoring         | /admin/sla              | Admin            |
| Escalation Management  | /admin/escalations      | Admin            |
| Agency Management      | /admin/agencies         | Admin            |
| User Management        | /admin/users            | Admin            |
| Triage Rules           | /admin/triage-rules     | Admin            |
| Audit Logs             | /admin/audit-logs       | Admin            |
| System Settings        | /admin/settings         | Admin            |
| Demo Portal            | /demo                   | Demo environment |

# 7. Database Design — Supabase PostgreSQL

## profiles

id UUID PK/FK auth.users; full_name TEXT; role ENUM (ADMIN/OFFICER); agency_id UUID nullable FK; created_at TIMESTAMPTZ. Stores authenticated staff profiles.

## agencies

id UUID PK; name TEXT; code TEXT unique; description TEXT; is_active BOOLEAN; created_at TIMESTAMPTZ. Stores public-service agencies.

## tickets

id UUID PK; tracking_code TEXT unique; title TEXT; description TEXT; category TEXT; location_text TEXT (alamat, kelurahan, RT/RW); priority ENUM (LOW/MEDIUM/HIGH/EMERGENCY); status ENUM (NEW/ACCEPTED/IN_PROGRESS/COMPLETED/REJECTED); urgency_score INTEGER; triage_reason TEXT; matched_keywords TEXT[]; agency_id UUID FK; reporter_name/contact nullable; is_anonymous BOOLEAN; sla_duration_minutes INTEGER; sla_deadline TIMESTAMPTZ; is_escalated BOOLEAN; escalated_at TIMESTAMPTZ nullable; escalation_reason TEXT nullable; transfer_count INTEGER; support_count INTEGER; completed_at TIMESTAMPTZ; created_at/updated_at TIMESTAMPTZ.

## ticket_evidence

id UUID PK; ticket_id UUID FK; storage_path TEXT; file_name TEXT; mime_type TEXT; file_size BIGINT; uploaded_at TIMESTAMPTZ.

## ticket_events

id UUID PK; ticket_id UUID FK; actor_id UUID nullable; event_type TEXT; old_value JSONB; new_value JSONB; public_note TEXT; internal_note TEXT; created_at TIMESTAMPTZ. Timeline event storage.

## ticket_transfers

id UUID PK; ticket_id UUID FK; from_agency_id UUID FK; to_agency_id UUID FK; reason TEXT; transferred_by UUID; created_at TIMESTAMPTZ.

## audit_logs

id UUID PK; ticket_id UUID FK; sequence_number BIGINT; event_type TEXT; payload JSONB; actor_id UUID; prev_hash TEXT; current_hash TEXT; created_at TIMESTAMPTZ. Hash chain.

## triage_rules

id UUID PK; keyword TEXT; category TEXT; agency_id UUID FK; priority ENUM; urgency_score INTEGER; sla_minutes INTEGER; is_active BOOLEAN.

## ticket_supports

id UUID PK; ticket_id UUID FK; fingerprint TEXT; created_at TIMESTAMPTZ. Pseudonymous support record to limit repeated support.

## system_settings

key TEXT PK; value JSONB; updated_by UUID nullable FK; updated_at TIMESTAMPTZ. Stores platform-wide configuration such as SLA calculation mode (calendar vs business hours) and public endpoint rate-limit thresholds.

## 7.1 Database Relationship Summary

- Agencies 1—N Profiles (officers assigned to agency).

- Agencies 1—N Tickets (current handling agency).

- Tickets 1—N Ticket Evidence.

- Tickets 1—N Ticket Events.

- Tickets 1—N Ticket Transfers.

- Tickets 1—N Audit Logs.

- Tickets 1—N Ticket Supports.

- Agencies 1—N Triage Rules.

Schema is a conceptual baseline. Before implementation, add indexes, check constraints, unique constraints, foreign-key actions, transaction boundaries, triggers where appropriate, and RLS policies. Consider separating private reporter details from public ticket fields.

# 8. Security & Privacy Requirements

- Supabase Auth is used for staff/admin authentication.

- Role must be determined server-side/database-side, not trusted from client input.

- Officer can access only tickets assigned to their agency, unless explicitly authorized.

- Admin has cross-agency privileges.

- Public tracking endpoint returns allowlisted public fields only.

- RLS is enabled for protected tables.

- Service role secret must never be shipped to the browser.

- Evidence storage is private; use authorized access or signed URLs.

- Internal notes must not appear in public tracking.

- Validate and sanitize user inputs and uploads.

- Apply rate limiting, spam controls, duplicate submission protections, and CAPTCHA if needed.

- Protect audit-log writes through server/database controls; clients must not directly edit or delete logs.

- Anonymous reports must not expose identity/contact fields publicly.

# 9. Non-Functional Requirements

| **Area**        | **Requirement**                                                                                          |
|-----------------|----------------------------------------------------------------------------------------------------------|
| Performance     | Pages and common actions feel responsive; target under ~3 seconds for initial view on normal connection. |
| Responsive      | Desktop-first but usable on tablet/mobile.                                                               |
| Security        | RLS, server-side validation, least privilege.                                                            |
| Integrity       | Hash chain verification available.                                                                       |
| Maintainability | Modular architecture, reusable UI, strict types.                                                         |
| Scalability     | Can add agencies/categories without redesign.                                                            |
| Accessibility   | Contrast, keyboard navigation, labels, readable states, plus optional client-side text scaling, high-contrast mode, and read-aloud. |
| Reliability     | Transactional updates and audit events; handle errors without partial data.                              |
| Consistency     | Status, ticket timeline, SLA, audit record remain synchronized.                                          |

# 10. UI/UX Direction

- Professional, credible, modern civic-tech style.

- Navy/dark blue for trust; teal/green for transparency and positive states; neutral backgrounds.

- Clear typography and accessible contrast.

- Status and SLA badges are consistent.

- Ticket code and tracking action are easy to find.

- Public dashboard is understandable to non-technical users.

- Officer dashboard emphasizes task queue, priority, and deadline.

- Avoid decorative elements that distract from data and actions.

# 11. Demo Data & Demo Requirements

- Seed 30–40 realistic simulated tickets across all statuses.

- Include safe, nearly overdue, overdue, completed, rejected, transferred, anonymous, and evidence-bearing scenarios.

- Include 4–6 simulated agencies with varied performance for dashboard comparison.

- Demo audit chains should be generated through the same event-creation logic and verify cleanly.

- Provide Admin and at least two Officer demo roles.

- Demo dataset must be isolated from production and clearly labeled as simulated.

- Include a controlled test case that detects tampering in an audit record.

# 12. Acceptance Criteria / Definition of Done

## Citizen

☐ Reports can be submitted without login.

☐ Tracking code is unique.

☐ Triage category, priority, agency, and reason are displayed.

☐ Evidence upload works with restrictions.

☐ Anonymous reporting works.

☐ Similar-report suggestion works.

☐ Ticket can be tracked without login.

## Officer

☐ Officer can authenticate.

☐ Officer can only access authorized agency tickets.

☐ Officer can accept and change status.

☐ Officer can add notes and completion evidence.

☐ Officer can transfer with a reason.

☐ Transfer does not reset SLA.

## Admin

☐ Admin can view all tickets.

☐ Overdue ticket view works.

☐ Escalation runs automatically.

☐ Admin can manage agencies and staff.

☐ Admin can inspect audit trail.

## Public Transparency

☐ Dashboard metrics match database.

☐ Agency comparisons and trends are available.

☐ Overdue labels are visible.

☐ Personal data is not exposed.

☐ Tracking timeline is complete and public-safe.

## Integrity

☐ Every critical change generates an audit event.

☐ Hash chain is generated correctly.

☐ Valid chain passes verification.

☐ Tampered event is detected.

☐ Client cannot mutate audit logs directly.

## Security

☐ RLS is tested.

☐ Officer cannot read another agency tickets.

☐ Client cannot assign arbitrary roles.

☐ Public endpoints are validated and rate-limited.

☐ Evidence is not publicly exposed by default.

☐ Demo role switching is unavailable in production.

# 13. Out of Scope

- GPS and interactive maps.

- Generative AI model for complaint analysis.

- AI chatbot.

- Blockchain.

- WhatsApp API integration.

- Email notification system.

- Native Android/iOS app.

- Citizen satisfaction rating.

- Complex PDF/Excel export.

- Community forum or social features.

- Real-time citizen-officer chat.

- Direct integration with real government systems.

- Automated corruption verdict or accusations.

# 14. Scrum Development Plan

Pengembangan Civitas menggunakan kerangka kerja **Scrum** secara iteratif dan inkremental untuk tim beranggotakan 3 orang, dengan target setiap Sprint menghasilkan *Potentially Shippable Increment* yang tervalidasi.

## 14.1 Scrum Team & Cadence

- **Product Owner:** Mengelola *Product Backlog*, memprioritaskan fitur berdasarkan nilai publik & kepatuhan PRD, serta memvalidasi *Acceptance Criteria*.
- **Scrum Master:** Memfasilitasi *ceremonies*, menjaga alur kerja tim sesuai `AGENTS.md`, dan menghilangkan *blocker* teknis/kolaborasi.
- **Developers (Cross-Functional):** Mengerjakan desain UI/UX, frontend Next.js, backend Route Handlers/Server Actions, serta schema & RLS Supabase secara kolaboratif.
- **Sprint Length:** 1 minggu per Sprint (6 Sprint total).
- **Scrum Ceremonies:**
  - *Sprint Planning* (awal Sprint): Memilih *Product Backlog Items* (PBI) dan menyepakati *Sprint Goal*.
  - *Daily Standup* (15 menit/hari): Sinkronisasi progres, rencana harian, dan *blocker*.
  - *Sprint Review* (akhir Sprint): Demo *Increment* yang sudah berjalan terhadap *Acceptance Criteria*.
  - *Sprint Retrospective* (akhir Sprint): Evaluasi proses kerja tim dan perbaikan untuk Sprint berikutnya.
- **Scrum Definition of Done (DoD):** Kode lolos `pnpm typecheck`, `pnpm lint`, `pnpm build`, memenuhi keamanan/RLS terkait, tidak mengandung secrets, dan terdokumentasi di commit `main`.

## 14.2 Product Backlog & Sprint Roadmap

| **Sprint** | **Sprint Goal** | **Product Backlog Items (PBI)** | **Increment / Deliverable** |
|---|---|---|---|
| **Sprint 1 — Foundation & Auth** | Fondasi teknis, database, dan autentikasi staf siap digunakan | Setup Next.js 16 + TS + Tailwind + Supabase, schema PostgreSQL (`agencies`, `profiles`, `tickets`, `triage_rules`, `system_settings`, dll.), RLS policies, Supabase Auth, login `/login`, dan layout dasar. | Aplikasi terhubung ke Supabase dengan RBAC & login Officer/Admin berfungsi. |
| **Sprint 2 — Citizen Reporting & Triage** | Warga dapat mengirim laporan tanpa login dengan klasifikasi otomatis | Form `/report` (validasi, upload bukti ke Storage, mode anonim), rule-based Smart Triage (`FR-02`), deteksi duplikat (`FR-09`), `/report/success`, dan riwayat lokal `localStorage`. | Alur pelaporan publik hingga mendapatkan tracking code & hasil triage selesai. |
| **Sprint 3 — Public Tracking & Officer Workflow** | Warga dapat melacak laporan dan petugas dapat menangani tiket instansi | `/track` & `/track/[code]` (field publik aman, tombol dukung), `/officer`, `/officer/tickets`, `/officer/tickets/[id]`, aksi terima, ubah status, catatan publik/internal, bukti, dan transfer antarinstansi. | End-to-end tracking publik dan manajemen kasus oleh petugas instansi. |
| **Sprint 4 — SLA, Escalation & Admin Ops** | SLA terpantau otomatis dan Admin dapat mengelola instansi, staf, serta rules | Countdown & status warna SLA (`FR-04`), scheduler/Edge Function eskalasi idempotent (`FR-08`), `/admin`, `/admin/tickets`, `/admin/sla`, `/admin/escalations`, `/admin/agencies`, `/admin/users`, `/admin/triage-rules`, `/admin/settings`. | Monitoring SLA, eskalasi otomatis, dan seluruh operasional Admin berjalan. |
| **Sprint 5 — Transparency & Audit Integrity** | Publik dapat memantau kinerja instansi dan integritas audit log terverifikasi | Dashboard transparansi `/transparency` (metrik agregat live, grafik tren, perbandingan instansi), hash chain SHA-256 (`FR-07`), `/admin/audit-logs`, tombol *Verify Integrity*, dan kasus uji *tampering*. | Dashboard transparansi publik dan verifikasi integritas kriptografis aktif. |
| **Sprint 6 — Demo Mode, Hardening & Release** | Lingkungan demo terisolasi, pengujian keamanan menyeluruh, dan rilis | Portal `/demo` (30–40 tiket simulasi, 5 instansi, role switcher terisolasi dari production), pengujian RLS & rate limiting, aksesibilitas UI, bug fixing, dan deployment ke Vercel. | Prototype Civitas stabil, teruji, dan siap dipresentasikan. |

# 15. Key Success Metrics (Prototype)

| **Metric**        | **Success Target**                                |
|-------------------|---------------------------------------------------|
| Report submission | Works without login and validates inputs.         |
| Auto triage       | Automatic classification with explainable reason. |
| Tracking          | Ticket lookup by code works.                      |
| Ticket management | Statuses and timeline synchronized.               |
| SLA               | Countdown and overdue states work.                |
| Transfers         | Reason and history recorded; SLA unchanged.       |
| Public dashboard  | Live database metrics, privacy-safe.              |
| Audit integrity   | SHA-256 chain validates and detects alteration.   |
| Escalation        | Overdue ticket is flagged automatically.          |
| Security          | RLS and role tests pass.                          |

# 16. Product Summary

Civitas adalah platform pengaduan dan pengawasan publik yang memungkinkan masyarakat menyampaikan laporan, memantau proses penanganan, dan melihat transparansi kinerja instansi melalui data. Dengan auto-triage, SLA monitoring, eskalasi, dashboard publik, dan audit trail kriptografis, Civitas berupaya memastikan setiap laporan memiliki proses, tanggung jawab, serta riwayat yang dapat diverifikasi.

**CIVITAS**

*Building Transparency, Empowering Citizens.*
