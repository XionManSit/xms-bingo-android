# Transisi V155 ke V156

Basis GitHub V155 M44 `7abf8cec828e3249e9021572daacd3783bb158e0` dicocokkan dengan checkout. Branch V156 dibuat dari SHA tersebut. Satu checkout aktif diperiksa. Tidak terlihat penulisan V155 lain pada saat pemeriksaan. Aktivitas agen di luar sesi ini tidak dapat dipastikan. Tidak ada perubahan pada branch V155. Rancangan uji migrasi Android lokal yang belum lulus disimpan terpisah dari basis.

V155 build signed `b054fbcd779896082ac9e3acf2bc27ca6678cff5` dan 112 aset diperiksa. Private Beta `io.github.xionmansit.twa.test` terpisah dari APK upgrade `io.github.xionmansit.twa`. Pemasangan langsung V154 ke V155 dalam AVD mempertahankan UID Android, waktu pemasangan, direktori data dan suara OFF. Verifikasi akun Firebase dilakukan terpisah dengan data sintetis. APK tersebut tetap berlabel 15501. [SHA-256](evidence/v156-transition/v155-apk-sha256.txt) · [Run signed](https://github.com/XionManSit/xms-bingo-android/actions/runs/50235842672)

- Android debug sintetis. 10.805 detik, 4.860 putaran, nol crash dan ANR pada jendela uji. PSS APK 99.034–119.024 KiB. Median kompositor Low 39,32 FPS, Auto 39,30 FPS, Medium 45,55 FPS. Medium turun hingga 23,90 FPS. Sekitar 29% frame HWUI tersendat. Jeda hasil sintetis 1,6 detik. Angka tidak sebanding langsung dengan sampel empat putaran cepat M36 sekitar 28 FPS. HP fisik belum diuji. ZIP 17211358865 SHA-256 `8acdaba5e79bee4132d4eb43df8d58a256bbd6ed249955f2a8c27e00f589e432`. [Data ringkas](evidence/v156-transition/android-summary.json) · [Run](https://github.com/XionManSit/xms-bingo-android/actions/runs/50237577989)
- Chromium. 10.833 detik, 10.900 putaran fixture, 112 aset cocok dengan APK signed. P95 antar-callback per siklus 16,7–16,8 ms. Bukan pengukuran GPU Android. ZIP 17212908370 SHA-256 `f342b1e2e032fd243a4c41f994e38f2b5b98c531333832219cb88a1500aae6dc`. [Data ringkas](evidence/v156-transition/web-summary.json) · [Run](https://github.com/XionManSit/xms-bingo-android/actions/runs/50241739661)
- Node 30, 60 dan 180 menit sudah terdokumentasi dalam V155. Sampel 24 jam masih terbuka. Bukti lawas untuk Rules, recovery, AI, biaya, Force Update, backup dan 26 judul tetap tersimpan di V155.
- Spark dan App Check belum membuktikan kelayakan layanan tepercaya di produksi. Slot resmi masih terkunci. Biaya aktual V156 belum diverifikasi. HP fisik, pemeriksaan legal, distribusi dan persetujuan pemilik tetap terbuka.

## Migrasi non-destruktif

V156 mengurangi katalog aktif menjadi 13, mempertahankan 21 identitas dan lima catatan slot historis pada data V155. Pisahkan pengenal game yang dapat dimainkan dari pengenal historis sebelum mengubah katalog. Pertahankan path room, statistik, poin, sesi dan referensi transaksi lama untuk audit. Jangan memindahkan saldo atau EXP melalui klien. Jangan remap saldo slot atau riwayat V155 ke tema V156. Kebijakan pengakuan saldo lama perlu keputusan produk sebelum transaksi V156 diaktifkan. Uji migrasi dengan data sintetis dan backup sebelum deployment.

Tahap 1 memiliki uji Auth dan RTDB sintetis baru, audit satu cakupan arsip koin dan EXP, serta adapter Apps Script yang hanya diuji menggunakan tiruan API. Runtime APK masih memakai basis V155 untuk bagian yang belum dimigrasikan.

## Penghentian integrasi Google

Pemilik mengeluarkan Google Sheets dan Apps Script dari cakupan V156 setelah uji manual. Bukti foto dari pemilik menunjukkan arsip sintetis tersimpan dan Smart Restore menampilkan SHA-256 cocok. Uji duplikasi live dan trigger tidak diperlukan lagi. Tidak ada proyek atau data Google yang dihapus. Adapter terakhir dapat ditelusuri di Git pada 9508a84. Prosedur cadangan lokal terenkripsi dan Firebase tetap berlaku.

## Jalur ranking kandidat

Katalog tertanam V156 menahan menu pertandingan terverifikasi selama layanan internal belum terhubung. Menu tidak meminta konfigurasi ranking V155. Jalur pertandingan santai yang diterima katalog tetap tersedia. [Bukti Chromium](evidence/v156-rank-gate.txt)

## Identitas kandidat Android V156

Metadata APK dan shell tertanam memakai 1.56.0 (15601), di atas V154 dan V155. Konfigurasi baru mempertahankan `io.github.xionmansit.twa` dengan akhiran `.test` pada debug. Flag publikasi tetap false. Uji Chromium menjalankan pemblokiran versi minimum, penolakan tawaran terlalu lama, konfirmasi admin, audit, dan rollback dengan policy sintetis. Identitas belum diperiksa pada APK signed. Pemasangan upgrade dengan sertifikat asli dan verifikasi data masih terbuka. [Bukti konfigurasi](evidence/v156-build-identity.txt)

### APK debug kandidat

Gradle `assembleDebug` berhasil dari checkpoint `aa1444567f93c17b47e808b4438265c155da6953` setelah Gradle 8.14.3, JDK 21, SDK 36 dan Build Tools 35/36 tersedia di workspace. APK diuji secara statis dengan `aapt`, `apksigner`, dan `verify-android.py`. Paket debug terpisah, sertifikat Android Debug, 113 aset lokal mempunyai hash yang sama, dan konfigurasi Capacitor tidak memuat URL server. APK disimpan di workspace untuk QA. Instalasi di HP, upgrade dengan sertifikat asli dan penandatanganan paket resmi masih menunggu verifikasi. [Identitas dan SHA-256 APK debug](evidence/v156-debug-apk.txt)

### Pemeriksaan awal upgrade

`tools/v156-upgrade-check.py` memeriksa SHA-256 baseline, paket asli, sertifikat resmi, dan versionCode sebelum QA memasang APK. Jika kandidat disertakan, alat memastikan kandidat cocok dengan metadata repo dan memiliki kode yang meningkat. Baseline resmi V154 diunduh ulang dan lolos pemeriksaan. APK debug V156 ditolak sesuai kebijakan upgrade. Baseline signed V155 dipin berdasarkan bukti T00 dan belum diuji ulang pada checkpoint ini. Tidak ada pemasangan atau migrasi data Android yang dijalankan. [Bukti preflight](evidence/v156-upgrade-preflight.txt)

### Retensi preferensi saat berganti aset

`tools/v156-webview-migration.cjs` membuka aset asli dari APK V154 resmi di Chromium, menyimpan lima preferensi dan ID perangkat sintetis, lalu memuat aset APK V156 debug pada origin yang sama. Lima preferensi dan ID tetap tersedia, ekspor pengaturan V154 bisa dipulihkan, dan tamu tetap terkunci. Semua jaringan eksternal diblokir. Cakupan ini belum memverifikasi pemasangan Android, sertifikat upgrade, UID Firebase, ledger atau data akun di perangkat. [Bukti migrasi aset](evidence/v156-webview-migration.txt)

### Build signed kandidat melalui runner

Workflow `.github/workflows/v156-signed-upgrade.yml` hanya berjalan dari branch kandidat pada repo ini. Ia memeriksa metadata sebelum memakai konfigurasi signing GitHub yang sudah ada. Workflow mengemas APK signed sebagai CMS terenkripsi dengan sertifikat pengiriman kandidat yang sudah ada. Hasil QA terpisah berisi checksum, paket, sertifikat dan bukti uji offline. Jalur upgrade memverifikasi baseline V154 terpaku, lalu menguji pemasangan V156 di atas V154, UID Android, direktori data, waktu pemasangan dan preferensi suara di AVD. Tidak ada aksi pembuatan rilis. Hasil workflow dan data akun Firebase perlu diverifikasi secara terpisah.

### Hasil signed dan upgrade V154 ke V156

Actions 50338544441 berstatus sukses pada commit sumber `4ff244d`. Verifikasi APK mencocokkan sertifikat asli, package, 113 aset, dan SHA-256. AVD offline mempertahankan UID Android, direktori data, waktu pemasangan, serta suara OFF setelah upgrade dan buka ulang. Artefak kandidat signed tersedia dalam arsip terenkripsi untuk sertifikat pengiriman yang ada. Uji ini belum mencakup UID akun, ledger, data pemain, jalur upgrade V155, atau HP fisik. [Bukti signed dan upgrade](evidence/v156-signed-upgrade.txt)

### Retensi akun sintetis saat berganti aset

Mode `--account` pada `tools/v156-webview-migration.cjs` membuka kedua aset APK di origin Chromium yang sama. SDK Auth diarahkan ke emulator dan Rules repo tetap dievaluasi di RTDB Emulator. Akun sintetis masuk melalui alur V154 dan sesi dipulihkan saat aset V156 dimuat. UID, profil, pemetaan email, statistik, saldo lama, preferensi dan jumlah akun tetap sama. Uji ini mencakup satu akun yang sudah tertaut. Skenario akun historis tanpa tautan, seluruh entri ledger, serta integrasi native dengan data server tetap menjadi gerbang tersendiri. [Bukti akun](evidence/v156-account-migration.txt)

Mode `--account --legacy-link` meniru akun terverifikasi yang memiliki profil lama tanpa pengikat UID dan tanpa indeks email. Login V156 memakai username lama melalui SDK Auth Emulator. UI menautkan UID dan membuat indeks sambil mempertahankan nama profil, statistik, saldo historis, dan satu identitas akun. [Bukti pemulihan tautan](evidence/v156-legacy-link.txt)

Uji ledger menambah dua entri historis sintetis, pemberian 50 dan pengembalian 5. UID yang sama membaca entri dan saldo 45 melalui Rules RTDB setelah aset V156 dimuat. Rekonsiliasi dan perbandingan snapshot utuh lulus untuk fixture ini. [Bukti ledger](evidence/v156-legacy-ledger.txt)

### Verifikasi signed setelah koreksi visual

Android dan Chromium pada Actions 50389832618 lulus untuk sumber `8c6a4ac`. SHA-256 APK `84ada3342be01e047d9a947d33208dea2bf6586cda04f7c911a0a612d9004515`. Peningkatan V154 di AVD offline mempertahankan UID Android, direktori data, waktu pemasangan, serta suara OFF setelah buka ulang. Arsip APK tetap terenkripsi. [Bukti terbaru](evidence/v156-signed-upgrade-latest.txt)

## T06o · Migrasi sintetis dari aset V155

Aset V155 dibangun dari snapshot beku M44 dan dibandingkan dengan sumber kandidat V156 `d3033b1`. Uji Chromium mempertahankan UID Firebase Emulator, profil, statistik, dua entri ledger, saldo 45, lima preferensi, dan ID perangkat. Backup pengaturan lama dapat dibaca dan dipulihkan. Uji pergantian aset ini memakai satu origin Chromium. Pemasangan APK signed langsung dari V155 masih terbuka. [Bukti](evidence/v156-v155-account-migration.txt)

## T06x · Verifikasi Android sebelum rilis

AVD API 35 memverifikasi APK debug 15601, katalog 13 judul, penolakan tamu, sesi sintetis, pemilih AI, serta perubahan dimensi landscape dan portrait. Run terakhir melewati inisialisasi Auth lalu berhenti di `adb dumpsys meminfo`; pemeriksaan runtime setelah aktivitas itu ikut timeout. Bukti 30 menit Chromium tetap berlaku untuk Chromium. Perangkat fisik belum tersedia melalui ADB. Masukan build runtime masih sama dengan sumber APK signed yang lulus upgrade V154. [Bukti Android](evidence/v156-native-orientation.txt) · [Bukti APK signed](evidence/v156-signed-upgrade-latest.txt)

## T06zi · Tindak lanjut Worker lokal

Setelah fetch `origin/v156-ultimate-smart-candidate`, HEAD tetap `51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc`; tidak ada patch Codex baru pada branch kandidat yang memperbaiki timeout Worker kedua. Implementasi protokol/lifecycle dibuat di branch terpisah `hermes-v156-worker-fix`, diuji Node dan kemudian dipush sebagai commit `85bf410`. Tidak ada bukti Android untuk commit tersebut. Rincian: [Termux](evidence/v156-worker-fix-termux.txt).

## T06zj · Workflow probe Android branch fix

Workflow native probe dibuka untuk branch `hermes-v156-worker-fix` saja di samping kandidat; artifact upload dilewati pada branch fix. Run [50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231) sukses pada API 36/WebView 133.0.6943.137, source `de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4`. Debug APK, Worker bundling, synthetic session, isolasi, 12 respons legal/3 sesi, teardown, orientasi dan runtime gate lulus; 0 exception/crash/ANR. rAF p95/max tinggi bukan FPS compositor. Signed/upgrade, soak panjang dan perangkat fisik tetap terbuka. [Bukti run](evidence/v156-worker-android-50604160231.txt)
