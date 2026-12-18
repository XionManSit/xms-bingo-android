# Kelayakan V155

## Admin Control Center · Tahap 10 ditahan

- [x] Simpan checkpoint Git 09g dan verifikasi pemulihan terpisah
- [x] Terima dan baca MASTER REVISI lengkap serta petakan persyaratan dan tahapan terdampak
- [ ] Audit ulang legalitas, keamanan, login, koneksi dan koin simulasi
- [ ] Verifikasi semua 26 judul, lima Slot Spin online, penolakan tamu dan ketiadaan mode latihan, AI Extreme, landscape dan fullscreen
- [ ] Uji ulang, bangun APK baru 1.55.0 (15501) dan verifikasi pembaruan dari V154
- [ ] Lengkapi bukti seluruh ketentuan master terbaru sebelum tahap 10
- [ ] Persetujuan eksplisit pemilik sebelum merge, perubahan Firebase produksi atau publikasi APK

- [x] R04 Hapus pilihan latihan M09a, akses langsung, pengundian hasil lokal dan penyimpanan bonus latihan.
- [x] R05 Chromium menolak jalur tamu lima slot dan rute papan, memeriksa reconnect, logout dan dua tombol awal.
- [ ] R06 Uji per judul terhadap bot lama dan posisi terukur, legalitas dan batas waktu.
- [ ] R08–12 Verifikasi server tepercaya, sesi, ranking, dana simulasi dan transaksi lintas perangkat. Endpoint akun masih terkunci pada Spark.
- [ ] R13–23 Profil energi dan memori perangkat, pemulihan seluruh sesi, pembaruan, audit data dan biaya sebanding.
- [ ] R24–27 Pertandingan penuh 26 judul, beban dan soak dengan durasi aktual.
- [ ] R28–30 APK signed dan upgrade terpisah, bukti profil, preferensi, data server, pemeriksaan hukum dan distribusi.

## Arsip pemeriksaan sebelum revisi · 09g

- [x] Basis V154 terverifikasi dan audit risiko praimplementasi
- [x] Navigasi, profil, chat, admin dan audit struktur kontrol
- [x] Isolasi ledger dan uji penolakan Rules
- [x] 26 game dan aset lokal
- [x] Regresi visual, label, fokus dan mode offline
- [x] Upgrade APK pengganti di atas V154
- [x] Gameplay Android untuk 26 judul
- [ ] Uji akun nyata, operasi sensitif menyeluruh dan HP fisik
- [ ] Paket kandidat dan checksum
- [ ] Peninjauan klasifikasi, persetujuan pemilik atas rilis dan perubahan produksi
- [ ] Android memutar arcade ke landscape penuh dan kembali ke potret ketika ditutup

## Bukti revisi parsial
- [x] Uji emulasi transaksi inti Firestore dan regresi Rules RTDB.
- [x] Katalog 26 dan geometri 5 slot dengan API sintetis di Chromium.
- [ ] End-to-end Auth + Functions, biaya, rate limit, pemulihan, admin, penolakan lintas akun dan validasi hasil ranking di backend.
- [ ] Migrasikan tes historis yang masih mengharapkan halaman offline dan puzzle. Jangan menganggap workflow 09g sebagai bukti baru.
- [ ] Uji native landscape, insets, Back, layar kecil, aktivitas dibuat ulang, profil performa dan jaringan, upgrade V154 dengan sertifikat asli.

## Pembaruan M13

- [x] M11 uji pemasangan signed dari 15401, data paket, sertifikat dan suara setelah restart.
- [x] M12 lima hasil dari handler server dan ledger emulator terhubung ke Chromium.
- [x] M13 uji keputusan worker dan isolasi informasi untuk empat strategi baru serta minimax Tic Tac Toe.
- [ ] Verifikasi ulang build setelah perubahan runtime, migrasi akun, ranking tepercaya, perangkat fisik dan seluruh gerbang yang masih terbuka.

## M23 · verifikasi M22

- [x] SHA-256 arsip debug M19 dan bukti signed M22 cocok dengan GitHub.
- [x] Uji upgrade AVD V154 ke M22 lulus, termasuk pemeriksaan crash dan ANR.
- [x] Satu jam simulasi lokal Node untuk lima mesin slot dan Reversi.
- [ ] FPS aktual, coretan bebas, uji perangkat dan sesi panjang dengan WebView.
- [ ] Migrasi profil Firebase beserta statistik, poin lama, preferensi dan isolasi slot.
- [ ] Ulangi signed dan upgrade jika aplikasi berubah setelah M22.
- [x] M24 migrasi UID Firebase sintetis dari aplikasi web tag V154 dalam satu konteks Chromium, dua reload, statistik dan konfirmasi saldo awal nol.
