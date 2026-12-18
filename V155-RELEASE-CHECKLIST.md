# Kelayakan V155

## Status per tahap · M40

Tahap 10 ditahan. Nomor M adalah checkpoint Git. Nomor R merujuk tahapan master. **Teruji** menyatakan cakupan di kolom bukti. **Parsial** masih membutuhkan verifikasi tambahan. **Tertahan** memerlukan akses atau keputusan pemilik.

| Tahap | Status | Bukti dan sisa pekerjaan |
|---|---|---|
| R01 Audit master | Teruji | 09g leluhur kandidat, keputusan pasca-M09a dan arahan M33 ada di SPEC |
| R02 Dependensi | Parsial | Audit arsitektur dan identitas tersedia. Bekukan versi dependensi dan ulas layanan sebelum rilis |
| R03 Lokal | Teruji | 112 berkas web tertanam. Hasil resmi tetap memerlukan server |
| R04 Hapus latihan | Teruji | Rute tamu dan gameplay tanpa koneksi ditolak dalam uji. Tidak ada pilihan latihan |
| R05 Akun | Parsial | Auth Emulator, reset, logout, dua reload dan akses langsung lulus. Tautan pemulihan Android nyata belum |
| R06 AI | Parsial | 18 hasil Chromium, uji posisi dan duel terpilih. Belum semua strategi dibandingkan pada perangkat sasaran |
| R07 Slot | Parsial | 5 judul, 27 kolom, 114 petak, bonus dan Stop. Belum ada spin resmi lintas HP |
| R08 Mesin resmi | Parsial | Lima hasil emulator dan pemulihan transaksi. Endpoint akun tetap terkunci |
| R09 Koin | Parsial | Saldo nol, alokasi, pengembalian, penolakan pemain dan isolasi. Uji layanan nyata tertahan |
| R10 Ledger | Parsial | Uji transaksi, duplikasi, audit, backup dan pemulihan di emulator. Uji operasional belum |
| R11 Admin | Parsial | 55 kontrol lama, sesi, konfirmasi dan Force Update. Pengujian lintas perangkat belum |
| R12 Otorisasi | Parsial | Auth, Rules, RBAC dan validasi hasil enam judul. App Check tepercaya serta validasi sisa ranking belum lengkap |
| R13 Visual | Parsial | Aset lokal, lima tema dan bonus. Tinjauan akhir ponsel belum |
| R14 Adaptif | Parsial | Low, Medium, Ultra, Auto dan pengurangan gerak. Stabilitas FPS Android belum terbukti |
| R15 Audio | Parsial | Isyarat suara, mute dan pembersihan node diuji. Haptic fisik belum |
| R16 Orientasi | Parsial | AVD potret, lanskap, Back dan dimensi. Cutout, multi-window dan rotasi fisik belum |
| R17 Sosial | Parsial | Lima tab, profil dan room emulator. Lintas HP dan push riil belum |
| R18 Firebase | Parsial | Sampel ranking sebanding dan beban sintetis. Cakupan biaya seluruh aplikasi belum |
| R19 Pemulihan | Parsial | Putus koneksi AI, respons spin hilang, rekonsiliasi, antrean ID. Pergantian radio dan process death Android belum |
| R20 Backup | Parsial | Ekspor dan impor emulator lokal. Retensi, sasaran waktu pemulihan dan operasi riil belum |
| R21 Pembaruan | Parsial | Force Update, rollback dan pemeriksaan versi endpoint. Peluncuran server dan pengujian rilis tujuan baru tertahan |
| R22 Kinerja | Belum lulus | M36 kompositor Low 28,55 FPS dan Auto 27,89 pada empat putaran per mode. Belum stabil 30 FPS |
| R23 Diagnostik | Parsial | Sanitasi dan sampling lokal. Pelaporan eksternal belum disetujui |
| R24 Game | Parsial | 18 hasil AI, 175 ronde kartu, 5 spin via emulator, 21 lobi di Android. Belum 26/26 end-to-end |
| R25 Keamanan | Parsial | 21 izin, 47 penolakan Rules, perlombaan transaksi, sesi, versi dan lintas UID di emulator |
| R26 Durasi | Parsial | Mesin Node 30, 60 dan 180 menit. WebView Android jangka panjang dan perangkat fisik belum |
| R27 Perbaikan | Parsial | Gerak sangkut saat respons lambat dan geometri dialog diperbaiki. FPS dan gerbang lain terbuka |
| R28 APK | Teruji | Dua APK signed M39, 112 aset identik per paket, SHA-256, verifikasi sertifikat dan pemasangan AVD |
| R29 Upgrade | Parsial | Upgrade langsung V154 ke M39 lulus. Identitas Firebase diuji terpisah dengan data sintetis. Belum ada bukti gabungan pada HP nyata |
| R30 Gold Master | Tertahan | Belum memenuhi gerbang wajib. Tidak ada izin distribusi atau aktivasi produksi |

Lihat [matriks 26 game](V155-GAMES.md) dan [bukti signed](evidence/v155-m40.txt). Rincian ada di [AI](V155-AI.md), [performa](V155-PERFORMANCE.md), [Firebase](V155-FIREBASE.md), [keamanan](V155-SECURITY.md), [pembaruan](V155-FORCE-UPDATE.md), [upgrade](V155-UPGRADE.md) dan [tes](V155-TEST-REPORT.md). Daftar berikut adalah riwayat per checkpoint. Gunakan tabel di atas untuk status lintas tahap.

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
