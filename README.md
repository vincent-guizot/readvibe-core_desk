# ReadVibe Ecosystem

ReadVibe menghubungkan aplikasi pembaca, CMS untuk staf, dan REST API dalam satu repositori. Setiap aplikasi memiliki dependency, environment, dan script sendiri.

| Aplikasi | Fungsi | Teknologi | Development |
| --- | --- | --- | --- |
| **ReadVibe** | Pencarian buku, rekomendasi mood, reading tracker, wishlist, dan profil | Next.js 16, React 19, Redux Toolkit, Bootstrap | [localhost:3350](http://localhost:3350) |
| **VibeDesk** | CMS dan backoffice untuk Admin serta Librarian | Vite, React 19, React Router 7, Redux Toolkit, Bootstrap | [localhost:3355](http://localhost:3355) |
| **VibeCore** | Autentikasi, katalog, aktivitas membaca, analytics, dan integrasi | Express, Sequelize, PostgreSQL | [localhost:3360](http://localhost:3360) |

## Struktur repositori

```text
applications/
  readvibe/       Aplikasi pembaca (Next.js 16 · :3350)
  vibedesk/       CMS dan backoffice Admin/Librarian (Vite + React 19 · :3355)
  vibecore/       REST API, Swagger/OpenAPI, model, migrasi, & seeder (Express · :3360)
documentations/
  api/            openapi.json statis (59 paths)
  architecture/   Arsitektur ekosistem
  assets/         Ilustrasi asli, logo, design system, & referensi
  backend/        Spesifikasi API, data, & response contract
  design/         Design system
  product/        Sitemap, fitur, & alur pengguna
  reports/        Laporan progres & QA
  security/       Matriks hak akses (Admin, Librarian, Member)
```

Jalankan npm dari folder aplikasi masing-masing; tidak ada npm workspace atau script npm di root. Kedua frontend mengakses VibeCore melalui REST API. Sebagian ilustrasi VibeDesk diimpor dari `documentations/assets/illustrations`, sehingga folder tersebut harus tersedia saat development dan build.

## Fitur VibeDesk

VibeDesk menyediakan **31 route halaman** dengan akses berdasarkan role:

- Buku: pencarian, filter, sorting, pagination, tambah, edit, detail, metadata, dan upload cover.
- Google Books: wizard pencarian, preview, pemetaan data, pemeriksaan duplikat, dan konfirmasi import melalui backend.
- Katalog: CRUD penulis, kategori, mood, serta editorial picks.
- Operasional: pengelolaan member dan staf, moderasi ulasan publik, serta dashboard.
- Analytics: wishlist intelligence dan statistik membaca dari agregat backend.
- Settings: konfigurasi sistem dan bobot rekomendasi yang tersimpan di PostgreSQL.

Form tambah dan edit menggunakan route tersendiri. Frontend menangani loading, error, retry, serta feedback mutasi. Halaman member, staf, recommendation settings, dan system settings dibatasi untuk Admin. Daftar route lengkap tersedia di [README VibeDesk](applications/vibedesk/README.md).

## Persiapan lokal

Siapkan Git, Node.js/npm yang kompatibel dengan dependency proyek, dan PostgreSQL yang berjalan. Contoh berikut memakai PowerShell. Setiap terminal baru dimulai dari root repositori. Salin template environment hanya jika `.env` belum tersedia.

### 1. Backend dan database

```powershell
cd applications/vibecore
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `applications/vibecore/.env` sesuai koneksi PostgreSQL:

```dotenv
PORT=3360
NODE_ENV=development
CORS_ORIGIN=http://localhost:3350,http://localhost:3355
JWT_SECRET=ganti_dengan_secret_acak_yang_panjang
JWT_EXPIRES_IN=7d
NEON_DATABASE_URL=
NEON_DIRECT_URL=
DB_USER=postgres
DB_PASSWORD=admin
DB_NAME=readvibe
DB_NAME_TEST=readvibe_test
DB_HOST=127.0.0.1
DB_PORT=1000
GEMINI_API_KEY=
GOOGLE_BOOKS_API_KEY=
```

Jika `NEON_DATABASE_URL` / `NEON_DIRECT_URL` kosong atau berupa placeholder, VibeCore otomatis fallback ke PostgreSQL 17 lokal di `localhost:1000` (`postgres` / `admin`). Saat `NODE_ENV=test`, koneksi selalu terisolasi ke database lokal `readvibe_test`.

Jika database belum ada, buat terlebih dahulu:

```powershell
npm run db:create
```

Untuk database baru maupun database yang sudah ada, jalankan migrasi lalu server:

```powershell
npm run db:migrate
npm run db:migrate:status
npm run dev
```

Migrasi mencakup metadata buku, penyimpanan settings, dan audit moderasi. Server tersedia di [localhost:3360](http://localhost:3360), Swagger UI di [localhost:3360/api/docs](http://localhost:3360/api/docs), dan OpenAPI JSON di `/api/openapi.json` (salinan statis: [`documentations/api/openapi.json`](documentations/api/openapi.json)).

### Akun Demo Default (Password semua: `123`)

Jalankan `npm run db:seed:all` lalu `node scripts/seed-local-demo.js` (khusus dev lokal `localhost:1000` / DB `readvibe`):

| Email | Role |
| --- | --- |
| `vincent@owner.com` | `Admin` |
| `admin@mail.com` | `Admin` |
| `tests@mail.com` | `Admin` |
| `librarian@vibedesk.app` | `Librarian` |
| `dino@mail.com` | `Member` |
| `dina@mail.com` | `Member` |

### 2. VibeDesk

Dari terminal baru di root repositori:

```powershell
cd applications/vibedesk
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Pastikan `applications/vibedesk/.env` berisi:

```dotenv
VITE_API_URL=http://localhost:3360
```

```powershell
npm run dev
```

Buka [VibeDesk](http://localhost:3355), lalu login menggunakan akun **Admin** atau **Librarian**. Akun Member tidak memiliki akses CMS.

### 3. ReadVibe

Dari terminal baru di root repositori:

```powershell
cd applications/readvibe
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Pastikan `applications/readvibe/.env` berisi:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:3360
```

```powershell
npm run dev
```

Buka [ReadVibe](http://localhost:3350). Untuk testing VibeDesk saja, cukup jalankan PostgreSQL, VibeCore, dan VibeDesk.

## Integrasi dan penyimpanan

Google Books dan Gemini dipanggil dari backend. Isi API key pada environment VibeCore untuk fitur terkait. Kredensial database, JWT secret, dan API key tidak boleh masuk ke variabel frontend `VITE_*` atau `NEXT_PUBLIC_*`.

Cover buku disimpan di backend. Saat deployment, gunakan penyimpanan persisten melalui `BOOK_COVER_STORAGE_DIR` dan sertakan direktori tersebut dalam backup. Detail format, batas ukuran, dan konfigurasi ada di [README VibeCore](applications/vibecore/README.md).

## Pemeriksaan dan build

Jalankan perintah dari direktori aplikasi terkait:

| Direktori | Pemeriksaan | Build |
| --- | --- | --- |
| `applications/readvibe/` | `npm run lint` | `npm run build` |
| `applications/vibedesk/` | `npm run lint` dan `npm test` | `npm run build` |
| `applications/vibecore/` | Tes terisolasi di bawah | `npm run build` |

Tes backend terisolasi, dari root repositori:

```powershell
cd applications/vibecore
node --test tests/backoffice.test.js tests/book-cover.test.js tests/book-update.test.js tests/book-metadata.test.js
```

Tes PostgreSQL opsional, prasyarat, dan hasil pemeriksaan implementasi terdokumentasi di [QA Report](applications/vibedesk/QA_REPORT.md). Pemeriksaan tampilan memakai fixture terisolasi; hasil tersebut tidak berarti seluruh alur telah diuji terhadap backend live. Google Books live dan deployment perlu diverifikasi di environment tujuan.

Untuk produksi, ReadVibe dan VibeCore menyediakan `npm start` setelah build. VibeDesk menghasilkan folder `dist/`; sajikan dengan fallback ke `index.html` agar route langsung bekerja. Sesuaikan URL API, CORS, dan environment sebelum build atau menjalankan server.

## Dokumentasi

- [ReadVibe: aplikasi pembaca](applications/readvibe/README.md)
- [VibeDesk: route, arsitektur frontend, dan kontrak API](applications/vibedesk/README.md)
- [VibeCore: backend, database, Swagger, dan integrasi](applications/vibecore/README.md)
- [Arsitektur dan database ekosistem](documentations/README.md)
- [OpenAPI JSON statis](documentations/api/openapi.json)
- [Pemetaan aset VibeDesk](applications/vibedesk/ASSET_USAGE_REPORT.md)
- [Hasil QA dan batas verifikasi](applications/vibedesk/QA_REPORT.md)
