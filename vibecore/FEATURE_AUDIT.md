# Audit fitur VibeCore

Tanggal: 10 Desember 2026. Branch: `vibecore`.

Cakupan: mencocokkan fitur yang tercantum di dokumentasi dengan router,
validator, service, model, dan pengujian. Seluruh 15 modul utama sudah memiliki
implementasi; tidak ditemukan modul kosong dalam cakupan tersebut. Empat celah
di bawah diperbaiki dan diuji dengan API serta PostgreSQL sebenarnya.

## Inventaris implementasi

| Modul | Fitur yang sudah tersedia | Bukti/catatan |
| --- | --- | --- |
| Auth | Register Member, login JWT, profil sendiri/publik, ubah password/email, hapus akun, forgot/reset password, pembatalan sesi lama | Tes akun, kredensial, ownership dan reset; SMTP lokal |
| Books | CRUD, pencarian/filter/sort/pagination, stok, ISBN/Google Books ID, metadata, mood, upload cover | CRUD nyata, round-trip metadata, validasi file, dan regresi transaksi |
| Authors | CRUD penulis dan proteksi penghapusan relasi buku | CRUD/RBAC |
| Categories | CRUD kategori/genre dan proteksi relasi | CRUD/RBAC |
| Moods | CRUD taksonomi dan relasi buku | CRUD/RBAC; validasi ID relasi |
| Editorial | CRUD pilihan kurator, bobot dan status aktif | CRUD/RBAC; bobot dipakai ranker |
| Reading | Mulai/selesai membaca, progres halaman, rating, kutipan, catatan privat, shelf publik, data Vibe Card | Ownership, persistence lintas klien, proyeksi publik dan moderasi |
| Wishlists | CRUD pribadi, prioritas High/Medium/Low, alasan, visibilitas, wishlist publik, transisi ke Reading | CRUD/RBAC, privasi dan integrasi lintas klien |
| Reviews | Ulasan per buku, judul, spoiler, visibilitas, pelaporan | Validasi, privasi dan moderasi |
| Moderation | Antrean/detail ulasan, approve/reject/flag/remove, alasan dan aktor keputusan | HTTP/RBAC, persistence audit, catatan privat tetap tersimpan |
| Recommendations | Vibe Matcher dari mood/teks, peringkat lokal, bobot kurasi dan penjelasan Gemini opsional | Ranker/preview dan input API diuji; provider nyata tidak dipanggil |
| Members | Daftar/detail/agregat aktivitas, status dan hapus Member | Admin-only, tanpa catatan privat; akun suspended/deleted ditolak |
| Staff | CRUD Admin/Librarian, role/status, proteksi self-lockout dan Admin aktif terakhir | RBAC dan transaksi akun/profil |
| Analytics | KPI dashboard, wishlist intelligence, tren membaca/mood, buku teratas | SQL agregat nyata, filter periode/kategori, rincian prioritas baru |
| Settings | Konfigurasi bobot, preview peringkat, toggle integrasi dan health endpoint | Validasi batas, persistence dan batas role; koneksi provider nyata belum diverifikasi |
| Integrasi Google Books | Pencarian metadata dan pemetaan hasil untuk import CMS/preview pembaca | Penanganan kegagalan provider serta toggle integrasi diuji; layanan nyata belum diverifikasi |

## Celah yang diselesaikan

1. **Mutasi buku dan mood belum atomik.** Kegagalan relasi sebelumnya meninggalkan
   buku baru atau metadata/mood lama yang sudah berubah sebagian. Create/update
   sekarang memakai satu transaksi; update mengunci baris buku. ID mood harus
   positif, unik, sesuai tipe dan mengacu ke data yang ada. Regresi juga memasang
   constraint sementara hanya pada database QA untuk membuktikan rollback setelah
   penulisan sudah dimulai.
2. **Input Vibe Matcher salah tipe belum ditolak.** `moodTags` bukan array,
   elemen nonteks/kosong, dan `queryText` bukan string kini menghasilkan 400
   `VALIDATION_ERROR`. Request mood saja atau teks saja tetap didukung.
3. **Finish reading mengubah keputusan moderasi.** Menandai selesai ulang kini
   mempertahankan status Flagged/Rejected dan flag spoiler yang tidak dikirim.
   Ulasan tersebut tetap tidak muncul di endpoint publik; catatan privat tetap
   tersimpan. Flag spoiler masih bisa diubah secara eksplisit.
4. **Rincian prioritas Wishlist Intelligence belum tersedia.** Endpoint
   `GET /api/analytics/wishlist-intelligence` menambah `priorityBreakdown` di
   setiap buku dan ringkasan keseluruhan. Hitungan High/Medium/Low mengikuti filter
   periode/kategori, tetap bernilai nol ketika kosong, dan tidak menampilkan
   alasan wishlist atau identitas pemilik.

   Pada envelope API, rincian tersedia di `data.priorityBreakdown` dan
   `data.rows[].priorityBreakdown`, misalnya `{ "High": 2, "Medium": 1, "Low": 1 }`.
   Parameter tetap mendukung `period=all|30|90|365`, `genreId`, dan `sort=deficit`.
   Field lama `rows`, `totalDemand`, `requestedBooks`, dan `stockDeficit` tetap ada.

## Verifikasi

- Baseline: 47 tes unit lulus dan 53 tes pada runner CRUD lulus.
- Sebelum perbaikan, keenam subtes regresi kelengkapan fitur gagal.
- Sesudah perbaikan: seluruh `tests/*.test.js` dengan tiga flag database aktif
  menghasilkan **107 lulus, 0 gagal, 0 dilewati**.
- Suite tersebut mencakup 401 request CRUD/RBAC lama, regresi fitur baru, transaksi,
  migration, reset password melalui SMTP lokal, dan klien produksi ReadVibe–VibeDesk.
- `npm run build`: lulus, 104 file source dikompilasi.
- `git diff --check`: lulus.
- Pengujian memakai database baru berawalan `vibecore_qa_` yang dibersihkan oleh
  harness; tidak menerapkan migration atau seeder ke database aplikasi pengguna.
- Pemeriksaan katalog PostgreSQL sesudah suite selesai: 0 database QA tertinggal.
- Tidak ada dependency atau migration baru.

Pengujian ulang lengkap (PowerShell dari direktori `vibecore`):

```powershell
$env:RUN_CRUD_DB_TESTS = '1'
$env:RUN_AUTH_DB_TESTS = '1'
$env:RUN_BOOKS_DB_TESTS = '1'
$testFiles = @(rg --files tests -g '*.test.js')
node --test --test-concurrency=4 @testFiles
npm run build
```

Regresi baru juga termasuk dalam `npm run test:unit` (validator) dan
`npm run test:crud` (API/database).

## Batas verifikasi

Pengiriman email ke inbox eksternal serta panggilan Google Books/Gemini nyata
belum diverifikasi dalam audit ini. Implementasi konektor sudah ada; pengujian
deployment memerlukan konfigurasi SMTP/provider yang sesuai. Pengujian tidak
mengirim email eksternal dan tidak mengonsumsi kuota AI/Google Books.

Digital Preview dan ekspor gambar Vibe Card adalah UI frontend. VibeCore sudah
menyediakan metadata preview dan data kartu; audit ini tidak menguji browser atau
hasil ekspor gambar. Audit ini juga tidak menyatakan seluruh perilaku production
bebas bug di luar skenario yang dijalankan.
