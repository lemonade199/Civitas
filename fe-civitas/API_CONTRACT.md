# Panduan Integrasi Backend (REST API) — CIVITAS Frontend

Frontend CIVITAS sudah dipisahkan antara **UI**, **State & Business Logic** (`src/context/CivitasContext.tsx`, `src/lib/sla.ts`), dan **Service / API Layer** (`src/services/apiClient.ts`, `src/services/civitasApi.ts`).

Secara default (saat `VITE_API_BASE_URL` kosong), aplikasi berjalan penuh secara mandiri menggunakan penyimpanan lokal browser (`localStorage`). Saat Anda mengisi `VITE_API_BASE_URL`, frontend otomatis mengirim request HTTP + header `Authorization: Bearer <token>` ke server backend Anda.

---

## 1. Cara Menyambungkan ke Backend

Buat file `.env` di root proyek:

```env
VITE_API_BASE_URL="http://localhost:8000/api"
```

Lalu jalankan frontend seperti biasa (`npm run dev` / `npm run build`). Pastikan server backend mengaktifkan **CORS** untuk origin frontend.

---

## 2. Daftar Endpoint yang Diharapkan Frontend

Seluruh tipe data lengkap dapat dilihat langsung di `src/types/civitas.ts` dan `src/services/civitasApi.ts`.

### Autentikasi & Profil Staf
| Method | Endpoint | Auth | Body / Respons |
| --- | --- | --- | --- |
| `POST` | `/auth/login` | Publik | Req: `{ email, password }` → Res: `{ token, expiresAt?, user }` |
| `GET` | `/auth/me` | Bearer | Res: `{ user }` |
| `POST` | `/auth/logout` | Bearer | Res: `204 No Content` |
| `POST` | `/auth/forgot-password` | Publik | Req: `{ email }` → Res: `{ message }` |
| `PATCH` | `/auth/profile` | Bearer | Req: `{ name, title }` → Res: `{ user }` |
| `POST` | `/auth/change-password` | Bearer | Req: `{ currentPassword, newPassword }` → Res: `{ ok: true }` |

### Tiket Laporan & Penanganan
| Method | Endpoint | Auth | Keterangan |
| --- | --- | --- | --- |
| `GET` | `/tickets` | Opsional | Daftar tiket (`Ticket[]`) |
| `GET` | `/tickets/track/:code` | Publik | Detail tiket & audit trail (`{ ticket, auditEvents }`) |
| `POST` | `/tickets` | Publik | Buat laporan baru → Res: `{ ticket, auditEvent? }` |
| `POST` | `/tickets/:id/support` | Publik | Tambah dukungan publik → Res: `{ ticket }` |
| `POST` | `/tickets/:id/accept` | Bearer | Terima tiket (`NEW` → `ACCEPTED`) |
| `PATCH` | `/tickets/:id/status` | Bearer | Ubah status `{ status, publicNote? }` |
| `POST` | `/tickets/:id/complete` | Bearer | Selesaikan tiket `{ resolutionNote, files }` |
| `POST` | `/tickets/:id/reopen` | Bearer (Admin) | Buka kembali tiket `{ reason }` |
| `POST` | `/tickets/:id/transfer` | Bearer | Alihkan instansi `{ targetAgencyId, reason }` (jangan reset SLA) |
| `POST` | `/tickets/:id/notes` | Bearer | Tambah catatan `{ publicNote, internalNote }` |
| `POST` | `/tickets/:id/attachments` | Bearer | Unggah bukti lapangan |

### Master Data, Triage, Audit & Pengaturan
| Method | Endpoint | Auth | Keterangan |
| --- | --- | --- | --- |
| `GET` / `POST` | `/agencies` | Publik / Admin | Ambil / tambah instansi |
| `PATCH` | `/agencies/:id/toggle` | Admin | Aktifkan / nonaktifkan instansi |
| `GET` / `POST` | `/users` | Admin | Ambil / tambah akun staf |
| `PATCH` | `/users/:id/toggle` | Admin | Aktifkan / nonaktifkan akun staf |
| `GET` / `POST` | `/triage-rules` | Publik / Admin | Ambil / tambah aturan klasifikasi |
| `PATCH` | `/triage-rules/:id/toggle` | Admin | Aktifkan / nonaktifkan aturan |
| `DELETE` | `/triage-rules/:id` | Admin | Hapus aturan klasifikasi |
| `GET` | `/audit-events` | Opsional | Daftar log rantai hash SHA-256 |
| `GET` / `PATCH` | `/settings` | Publik / Admin | Metode SLA & batas kirim (`SystemSettings`) |

---

## 3. Format Error Standar

Jika backend mengembalikan status `4xx` atau `5xx`, kembalikan JSON berikut agar frontend otomatis menampilkan pesan error yang ramah di UI:

```json
{
  "message": "Email atau password tidak sesuai.",
  "code": "INVALID_CREDENTIALS"
}
```
