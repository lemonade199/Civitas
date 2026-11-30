# AGENTS.md --- Civitas

> Panduan kerja untuk AI agents dan developer yang berkontribusi pada
> Civitas. Baca file ini sebelum melakukan perubahan kode. Jika ada PRD,
> keputusan tim, atau dokumentasi yang lebih spesifik, gunakan dokumen
> tersebut sebagai sumber requirement.

## 1. Konteks Project

Civitas adalah web application yang berfokus pada layanan/aduan
masyarakat dan tata kelola publik. Tujuan implementasi adalah membangun
aplikasi yang berguna, mudah dipahami, aman, dan sesuai requirement
dalam PRD.

-   **Tech stack utama:** TypeScript, Next.js (App Router), React,
    Tailwind CSS, Supabase.
-   **Deployment target:** Vercel (jika sesuai konfigurasi project).
-   **Database/Auth:** Supabase, dengan pengaturan akses dan keamanan
    yang benar.
-   **Sumber requirement utama:** PRD Civitas, keputusan tim, serta
    dokumen project yang tersedia di repository.

Jangan mengarang requirement yang belum ditetapkan. Jika detail
requirement belum jelas atau saling bertentangan, cari dokumentasi yang
relevan dan laporkan ketidakjelasan sebelum membuat keputusan yang
berdampak besar.

## 2. Kepatuhan Techcomfest 2027

Project ini dibuat untuk Web Application Competition Techcomfest 2027.
Patuhi ketentuan karya pada rulebook:

-   Karya harus orisinal dan dikembangkan oleh tim.
-   **Jangan menggunakan website template, dashboard template, atau
    template project siap pakai sebagai dasar karya.**
-   Jangan menyalin/clone source code aplikasi pihak lain lalu mengubah
    branding atau tampilannya.
-   Framework dan tooling diperbolehkan sesuai rulebook; setup framework
    standar bukan alasan untuk menggunakan template website siap pakai.
-   Aset (ikon, logo, font, gambar, dan lainnya) harus digunakan secara
    bertanggung jawab dan sesuai lisensi.
-   Hindari unsur SARA, pornografi, promosi yang dilarang, serta konten
    yang melanggar hukum.
-   Tim harus dapat menunjukkan, memahami, dan mempertanggungjawabkan
    source code saat verifikasi.

**Interpretasi aman:** AI boleh membantu setup framework, menulis dan
menjelaskan kode, debugging, refactoring, serta testing. Namun desain,
solusi, fitur, dan implementasi Civitas harus dikembangkan berdasarkan
PRD dan keputusan tim sendiri, bukan menyalin karya/template pihak lain.

## 3. Aturan Penggunaan AI

AI diperbolehkan sebagai alat bantu pengembangan, dengan ketentuan:

1.  Anggota tim tetap bertanggung jawab atas seluruh kode, termasuk kode
    yang dibuat AI.
2.  Jangan membuat implementasi yang tidak dipahami atau tidak dapat
    dijelaskan oleh tim.
3.  Untuk perubahan yang signifikan, jelaskan tujuan, pendekatan, file
    yang diubah, dan trade-off.
4.  Jangan mengklaim test, build, audit, atau verifikasi telah berhasil
    jika belum benar-benar dijalankan.
5.  Jangan memasukkan secrets, API keys, token, password, credentials,
    atau data pribadi/sensitif ke prompt, log, source code, maupun
    commit.
6.  Jangan membuat atau menampilkan data pribadi nyata untuk testing.
    Gunakan data dummy yang aman.
7.  Jangan mengambil kode dari sumber eksternal tanpa memeriksa lisensi,
    konteks, dan kesesuaiannya; hindari copy-paste yang tidak dapat
    dipertanggungjawabkan.
8.  Jika menggunakan library, package, API, atau aset eksternal baru,
    pastikan kebutuhan dan lisensinya relevan. Sebutkan penambahan
    tersebut dalam laporan.
9.  Jika diminta, berikan penjelasan sederhana agar developer dapat
    mempelajari kode yang dibuat.
10. AI bertindak sebagai coding assistant, bukan pengganti keputusan
    tim.

## 4. Workflow Wajib Sebelum Coding

Sebelum mengubah repository:

1.  Periksa `AGENTS.md` ini dan instruksi lain yang berlaku.
2.  Audit repository: struktur folder, package manager, scripts,
    konfigurasi, implementasi existing, dan status Git.
3.  Cari serta baca PRD atau dokumentasi terkait task.
4.  Pahami fitur yang diminta, acceptance criteria, dependensi, dan area
    yang berpotensi terdampak.
5.  Periksa apakah fitur atau solusi sudah ada agar tidak membuat
    duplikasi.
6.  Buat rencana ringkas untuk task yang besar atau berdampak luas.
7.  Implementasikan perubahan sekecil dan sespesifik mungkin untuk
    memenuhi requirement.

Jangan melakukan rewrite besar, menginisialisasi ulang project, atau
menghapus implementasi existing tanpa alasan yang kuat dan persetujuan
jika perubahan berisiko.

## 5. Prinsip Implementasi

-   Ikuti pola dan konvensi yang sudah digunakan repository.
-   Gunakan TypeScript dengan typing yang jelas; hindari `any` kecuali
    benar-benar diperlukan dan diberi alasan.
-   Pilih solusi sederhana, readable, maintainable, dan sesuai
    kebutuhan.
-   Hindari overengineering, abstraksi prematur, dependency yang tidak
    perlu, dan fitur di luar scope.
-   Jangan membuat dummy/mock data sebagai pengganti implementasi nyata,
    kecuali untuk UI preview, development, atau testing dan diberi label
    jelas.
-   Jangan meninggalkan `TODO`, placeholder, tombol inert, atau fitur
    pura-pura berfungsi tanpa mencatatnya.
-   Jangan mengubah behavior fitur lain tanpa memahami dampaknya.
-   Perhatikan loading, empty, error, success, dan state yang relevan.
-   Perhatikan responsive layout serta aksesibilitas dasar pada UI.
-   Jangan mengorbankan keamanan demi kemudahan development.

## 6. Frontend --- Next.js, React, TypeScript, Tailwind

-   Gunakan Next.js App Router dan ikuti struktur route yang sudah ada.
-   Gunakan Server Components secara default; gunakan Client Components
    hanya ketika membutuhkan interaksi/state/browser API.
-   Tempatkan komponen reusable di lokasi shared yang sesuai struktur
    repository.
-   Komponen feature-specific tetap dekat dengan fitur terkait.
-   Hindari file/component terlalu besar; pecah berdasarkan tanggung
    jawab yang jelas.
-   Jangan membuat desain halaman final tanpa merujuk PRD, desain, atau
    arahan tim.
-   Jangan menggunakan template UI siap pakai yang dilarang rulebook.
-   Gunakan semantic HTML, keyboard accessibility, label input, dan
    focus states.
-   Pastikan layout bekerja pada ukuran layar yang relevan.
-   Jangan hardcode secrets atau data sensitif di frontend.

## 7. Backend, Data, dan Supabase

-   Validasi input di server; jangan hanya mengandalkan validasi UI.
-   Pastikan authorization dilakukan di server/database, bukan hanya
    menyembunyikan tombol di UI.
-   Terapkan Supabase Row Level Security (RLS) pada tabel yang terekspos
    sesuai kebutuhan akses.
-   Jangan pernah mengekspos Supabase service-role key ke client atau
    repository.
-   Gunakan environment variables dan dokumentasikan nama variabel di
    `.env.example` tanpa nilai rahasia.
-   Gunakan query yang aman dan hindari membangun query dari input
    mentah yang tidak divalidasi.
-   Pertahankan konsistensi data dan tangani error database secara
    eksplisit.
-   Jangan mengubah schema, migration, policy, atau data penting tanpa
    memeriksa dampaknya.
-   Jika membuat atau mengubah schema/policy, dokumentasikan perubahan
    dan cara menerapkannya.
-   Pastikan akses terhadap data warga/aduan hanya sesuai kewenangan dan
    kebutuhan.

## 8. Keamanan dan Privasi

Periksa risiko berikut saat relevan:

-   Authentication dan authorization.
-   RLS dan akses langsung ke database.
-   Validasi serta sanitasi input.
-   Kebocoran secrets atau data sensitif.
-   XSS, CSRF, open redirect, injection, dan abuse terhadap endpoint.
-   Rate limiting atau perlindungan spam untuk endpoint/form publik jika
    dibutuhkan.
-   Error message yang tidak membocorkan detail internal.
-   Upload file: tipe, ukuran, nama, penyimpanan, dan akses.
-   Logging: jangan merekam credentials atau data pribadi yang tidak
    diperlukan.

Jangan mengklaim aplikasi aman secara menyeluruh hanya karena
pemeriksaan terbatas telah dilakukan. Jelaskan cakupan audit dan
keterbatasannya.

## 9. Testing dan Validasi

Pilih pemeriksaan sesuai perubahan. Jalankan yang tersedia di
repository, misalnya:

-   Lint.
-   Type check.
-   Unit test.
-   Integration test.
-   Build.
-   Manual flow atau browser testing jika tersedia.

Setelah perubahan: 1. Jalankan test yang relevan. 2. Periksa output dan
error. 3. Perbaiki regresi yang disebabkan oleh perubahan. 4. Laporkan
test yang berhasil, gagal, tidak dijalankan, atau terhalang.

Jangan menyatakan PASS tanpa bukti dari hasil menjalankan pemeriksaan.

## 10. Git dan Kolaborasi 3 Orang

-   Periksa branch dan status Git sebelum bekerja.
-   Jangan menghapus, menimpa, atau merapikan perubahan yang bukan milik
    task tanpa izin.
-   Jangan mengubah file yang sedang dikerjakan anggota lain jika tidak
    perlu.
-   Hindari perubahan lintas modul yang tidak relevan.
-   Jangan commit, push, reset, rebase, force-push, atau mengubah
    branch utama tanpa instruksi/otorisasi. Merge diperbolehkan bila
    diperlukan untuk sinkronisasi branch.
-   Jika ada konflik atau perubahan tim yang berisiko tertimpa, berhenti
    dan laporkan.
-   Gunakan commit yang fokus dan deskriptif jika commit diminta.
-   Sebelum selesai, tampilkan ringkasan file yang berubah.

## 11. Dependency dan Aset Eksternal

Sebelum menambahkan package: - Pastikan package memang diperlukan. -
Periksa kompatibilitas dengan stack dan versi project. - Hindari
dependency yang redundant. - Jangan memasang package untuk fungsi kecil
yang dapat dilakukan secara sederhana dengan tooling existing. -
Sebutkan package baru dan alasan penggunaannya.

Untuk aset: - Jangan mengambil aset berhak cipta secara sembarangan. -
Periksa lisensi dan atribusi yang diperlukan. - Jangan menggunakan logo
atau identitas pihak lain seolah-olah milik Civitas. - Prioritaskan aset
buatan tim atau aset dengan lisensi yang jelas.

## 12. Batas Perubahan

-   Kerjakan scope yang diminta saja.
-   Jangan melakukan refactor besar sebagai efek samping task kecil.
-   Jangan mengubah stack atau arsitektur tanpa alasan kuat dan
    persetujuan.
-   Jika menemukan masalah lain, catat sebagai rekomendasi terpisah,
    kecuali masalah tersebut menghalangi task atau merupakan risiko
    keamanan kritis.
-   Jangan membuat requirement baru atas inisiatif sendiri.

## 13. Dokumentasi dan Handoff

Untuk perubahan yang bermakna, berikan laporan akhir singkat dengan:

### Ringkasan

Apa yang dilakukan dan mengapa.

### File yang diubah

Daftar file dan tujuan perubahan.

### Validasi

Perintah pemeriksaan yang dijalankan beserta hasil aktual.

### Catatan

Dependency baru, perubahan konfigurasi, migration, keterbatasan, atau
hal yang perlu dilakukan anggota tim.

### Penjelasan

Jika kode/logic cukup kompleks, jelaskan cara kerjanya dengan bahasa
sederhana agar anggota tim dapat memahami dan mempertanggungjawabkannya.

## 14. Checklist Sebelum Menyelesaikan Task

-   [ ] Requirement/PRD sudah diperiksa.
-   [ ] Scope task tidak melebar.
-   [ ] Tidak menggunakan website/dashboard template.
-   [ ] Kode dapat dipahami dan dipertanggungjawabkan.
-   [ ] Tidak ada secrets atau data pribadi yang ikut tercommit.
-   [ ] Security dan authorization diperhatikan.
-   [ ] Error/loading/empty states ditangani jika relevan.
-   [ ] Pemeriksaan yang relevan sudah dijalankan.
-   [ ] Perubahan existing milik anggota lain tidak tertimpa.
-   [ ] Dokumentasi dan laporan akhir diperbarui bila diperlukan.

------------------------------------------------------------------------

## 15. Aturan Commit
Periksa branch, remote, dan status Git sebelum bekerja.
Jangan menghapus, menimpa, atau merapikan perubahan yang bukan milik
task tanpa izin.
Jangan mengubah file yang sedang dikerjakan anggota lain jika tidak
perlu.
Hindari perubahan lintas modul yang tidak relevan.
Setiap kali AI menyelesaikan perubahan kode atau file dalam task,
perubahan tersebut wajib di-commit dan di-push ke remote branch yang
sedang digunakan sebelum melanjutkan ke task/perubahan berikutnya.
Buat commit terpisah, fokus, dan deskriptif untuk setiap perubahan
logis; jangan menumpuk beberapa task yang tidak berkaitan dalam satu
commit.
Sebelum commit dan push, periksa diff serta pastikan tidak ada
secrets, credentials, data pribadi, file yang tidak relevan, atau
perubahan milik anggota lain yang ikut tersertakan.
Jalankan pemeriksaan yang relevan sebelum push. Jika pemeriksaan gagal,
jangan menyembunyikan kegagalan; laporkan dan push hanya jika perubahan
aman serta kegagalan tersebut tidak membuat perubahan tidak layak
dibagikan.
Push hanya ke branch kerja yang benar. Dilarang force-push, reset,
rebase, atau mengubah branch utama tanpa persetujuan eksplisit. Merge
diperbolehkan untuk sinkronisasi perubahan dengan remote.
Jika remote/branch tidak tersedia, terjadi konflik, ada perubahan tim
yang berisiko tertimpa, atau push gagal, berhenti dan laporkan; jangan
mencari jalan pintas yang berisiko.
Sebelum selesai, tampilkan ringkasan file yang berubah, commit yang
dibuat, branch tujuan, dan status push.
dan jangan membuat branch baru, selalu push ke branch main.

**Prinsip utama Civitas:** bangun solusi orisinal berdasarkan
requirement, gunakan AI secara bertanggung jawab, prioritaskan keamanan
dan kualitas, serta pastikan seluruh anggota tim memahami karya yang
mereka buat.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
