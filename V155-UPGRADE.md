# Upgrade Android V154 ke kandidat revisi

Hasil terkini tercatat pada bagian M40. Ulangi upgrade bila APK berubah. Debug memakai suffix .test sehingga tidak mengukur penggantian instalasi V154. Konfigurasi rilis tetap io.github.xionmansit.twa, 1.55.0, 15501. tools/v155-verify-update.py memeriksa identitas dan sidik jari historis. Jangan menjalankan alur rilis lama dengan prasyarat puzzle offline.

Saat gerbang lain lulus, gunakan instalasi V154 dengan profil sintetis, sesi dan preferensi tersimpan. Rekam UID, saldo/urutan ledger poin, statistik, jumlah riwayat dan pengaturan. Verifikasi kedua sertifikat terlebih dahulu. Pasang kandidat dengan pembaruan di tempat tanpa uninstall atau clear data. Periksa paket, versi, akun, preferensi, ledger lama, saldo slot awal nol atau sesuai server, dan transaksi tertunda. Ulangi pembukaan serta cek SHA-256 APK dan aset. Tahan publikasi sampai seluruh bukti valid.

## M40 · pasang langsung V154 ke M39

[Run 50235842672](https://github.com/XionManSit/xms-bingo-android/actions/runs/50235842672) membangun sumber b054fbcd779896082ac9e3acf2bc27ca6678cff5. [Bukti](evidence/v155-m40.txt). Kedua paket menggunakan versi 1.55.0 (15501), penanda tangan tunggal dengan sidik jari SHA-256 V154 2d5838f43914a65b983e7938fd5ac67f023ef6339289d9fe9e151cae1d087c87 dan tanpa debug. Verifikasi ulang lokal dengan membuka CMS, membandingkan dua digest arsip GitHub dan SHA-256 APK, membaca AndroidManifest biner dan membandingkan isi 112 berkas aset setiap APK dengan www. Tidak ada server URL pengganti.

| APK | Byte | SHA-256 |
|---|---:|---|
| XMS-V155-Private-Beta.apk | 10436762 | d913398c299bf93128679a21e561707959b90f336c9c93e195e40260477c43fd |
| XMS-V155-Upgrade-15401.apk | 10436750 | f41540a7c4afe372ae55392ea172974bfbe4632045c29d064a3089ecc5c07959 |

AVD API 35 terisolasi. Pasang APK resmi V154 dengan SHA-256 f9725d152af8f4cdc8b5f237e5232313114e692f912b45f815daa80623086719. Ubah suara ke OFF. Pembaruan in-place ke V155 dengan adb install -r mempertahankan UID Android, direktori data, waktu pemasangan awal serta OFF pada dua peluncuran sesudah upgrade. Private Beta dipasang terpisah, diluncurkan dan terlihat menampilkan Masuk dan Daftar. Nol exception Android, crash dan ANR yang teramati dalam kedua jendela pengujian. Bukti transfer akun sintetis ada di M24 dan [regresi M35](evidence/v155-m36.txt). Bukti terpisah ini belum menjamin seluruh akun dan data pengguna riil di perangkat fisik.

## Arsip sebelum master revisi

[Pengujian upgrade](https://github.com/XionManSit/xms-bingo-android/actions/runs/50084838893/job/154414939588) lulus pada Android Emulator API 35, x86_64. APK berasal dari [commit c413f83](https://github.com/XionManSit/xms-bingo-android/commit/c413f837e488c4b747b478dbdce73560a4d51ebd). [Uji ulang tampilan dan arcade](https://github.com/XionManSit/xms-bingo-android/actions/runs/50084838893/job/154414940402) memeriksa 26 papan pada APK debug terpisah. Artefak fb05c50 dan 8027b55 sudah diganti karena masalah ukuran simbol pada WebView. Jangan gunakan artefak lama.

| Pemeriksaan | V154 resmi | Kandidat V155 |
|---|---|---|
| Identitas | io.github.xionmansit.twa | io.github.xionmansit.twa |
| Versi | 1.54.0 (15401) | 1.55.0 (15501) |
| Ukuran | 8.358.095 byte | 8.893.816 byte |
| Instalasi API 35 | Berhasil | Pembaruan di atas V154 berhasil |
| Suara | Diubah dari ON ke OFF | Tetap OFF setelah mulai ulang |
| Instalasi | Dicatat sebelum pembaruan | UID, waktu instalasi pertama dan direktori data sama |

- SHA-256 APK [V154](https://github.com/XionManSit/xms-bingo-android/releases/tag/v15401) `f9725d152af8f4cdc8b5f237e5232313114e692f912b45f815daa80623086719`
- SHA-256 APK kandidat `5048bada1d448658d4384a1662b3336371ef52dcda2c5a735a1eac5ca06d755e`
- SHA-256 sertifikat keduanya `2d5838f43914a65b983e7938fd5ac67f023ef6339289d9fe9e151cae1d087c87`

GitHub Actions memeriksa sertifikat melalui apksigner, identitas melalui aapt, mematikan jaringan, memasang V154, mengganti preferensi melalui antarmuka, lalu menjalankan `adb install -r` dan memeriksa ulang data paket. Arsip hasil uji dienkripsi sebelum dikirim ke penyimpanan artefak. Verifikasi lokal pascaunduh mencocokkan sertifikat pada blok penandatanganan v2, ukuran dan hash APK serta isi 97 berkas terhadap www. Tidak ada alamat server jarak jauh pada konfigurasi Capacitor.

## Penyimpanan dan akun

Chromium mempertahankan 12 entri penyimpanan setelah pergantian paket web. Pemulihan preferensi V154 berhasil pada restart kedua. Uji cache Spark mempertahankan lima preferensi, mengganti cache V154 dan memuat seluruh atlas, panorama dan sampul dalam keadaan offline. Emulator database menguji 10 variasi migrasi dengan data sintetis dan simulasi Firebase Auth.

Pengujian hanya menjamin kondisi yang teramati. Tidak ada pengujian dengan akun pemain sungguhan, verifikasi migrasi setiap data cloud, pengujian perangkat fisik atau pengujian setiap versi Android. APK kandidat memakai paket serta sertifikat resmi. Memasangnya pada perangkat utama dapat memperbarui aplikasi lama dan membatasi pemasangan kembali V154. Gunakan perangkat uji terisolasi.

**Catatan pemeriksaan visual.** c413f83 masih potret pada Android. Kandidat ini akan diganti setelah uji rotasi.

## M11 · uji pembaruan kandidat online

Pemicu tools/v155-signed-review.json menguji pemasangan di atas rilis V154 terverifikasi, dengan sertifikat asli yang tetap di GitHub Actions. Penanda historis tools/v155-native.json tetap menjalankan kedua rangkaian historis melalui dua workflow. Pekerjaan signed tidak memublikasikan APK maupun metadata pembaruan. Artefak APK hanya dalam bentuk terenkripsi. Persetujuan distribusi dan status tahap 10 terpisah.

V154 memakai menu untuk mengubah suara. Tamu V155 tidak dapat membuka menu. Teks pasif pada panel Masuk dan Daftar membaca preferensi xms_suara ketika OFF. Pemeriksaan setelah update dan peluncuran ulang mensyaratkan teks itu. Pengujian tidak mengisi identitas Firebase, sehingga hanya membuktikan persistensi preferensi dan UID paket Android jika berhasil. UID Firebase, saldo dan akun perlu bukti tambahan dari lingkungan nonproduksi.

## Bukti M11 · pembaruan Android lulus sebagian

[Run signed 50152621167](https://github.com/XionManSit/xms-bingo-android/actions/runs/50152621167) berhasil pada b8aabed83695ef2de73d0c7c4671ae12788573ca. Bukti 17162895875 diperiksa ulang dengan SHA-256 3bc3545f883e0a269057368e2c14b128bff7531f676714739a5cc740b53431ee. Lihat [hasil](evidence/v155-m11.txt). Rilis resmi V154 15401 dan APK uji V155 15501 cocok pada io.github.xionmansit.twa dan sertifikat 2d5838f43914a65b983e7938fd5ac67f023ef6339289d9fe9e151cae1d087c87. APK hasil build 10.424.358 byte, SHA-256 fd300cdc5d0dd2213e3dfcc9951e128b3dbb545c48028b42235671bb950c8641. UID paket Android, waktu instalasi pertama, direktori dan suara OFF bertahan sesudah instalasi dan peluncuran ulang. Belum ada bukti kontinuitas akun Firebase. Build ini mendahului M12 dan M13. Jangan distribusikan.

## M23 · hasil signed M22

[Run 50203888208](https://github.com/XionManSit/xms-bingo-android/actions/runs/50203888208) pada ee2a9cbc8cf3641a29cf6a3014ba50315a6fffaa lulus. Paket io.github.xionmansit.twa, versi 1.55.0 (15501), sertifikat V154 dan V155 identik. SHA-256 APK signed `03f74775e5767183cb20af40d05688094368866818d4075dd225077819e46f26`. Arsip bukti telah diverifikasi independen terhadap digest GitHub. Hash APK berasal dari runner yang memeriksa berkas sebelum penyegelan. Artefak uji terenkripsi 17185614124 disimpan terbatas 7 hari. Tidak ada distribusi.

Upgrade dari V154 (15401) mempertahankan UID Android, direktori, waktu pemasangan dan preferensi suara OFF dua kali setelah peluncuran. Nol eksepsi Android, crash aplikasi atau ANR pada jendela uji ini. [Bukti](evidence/v155-m23.txt). Hasil sebelumnya tetap di riwayat. Identitas Firebase dan poin tidak diuji dalam AVD terisolasi ini.

## M24 · profil Firebase sintetis

Jalankan `bash tools/v155-migrate.sh` dengan Firebase CLI, Chromium Playwright dan dependensi Functions lokal. Skrip memverifikasi tag v15401 pada 86bcf9b13c2b548025a0868a98b3cc2f65aca43d lalu menyiapkan aset kedua versi. Pengujian memakai satu konteks Chromium tanpa service worker. Ganti tujuan Firebase ke emulator sebelum memuat SDK. Daftar dan masuk otomatis di V154 melalui tombol. Tambahkan kepemilikan item lama serta statistik dengan Admin SDK emulator. Matikan suara menggunakan fungsi V154. Ganti aset pada origin yang sama, lalu buka V155 dua kali tanpa memasukkan kembali kredensial.

[Bukti](evidence/v155-m24.txt) memverifikasi UID Auth, relasi profil, peran pemain, ID perangkat lokal, pengaturan suara, statistik dan dua item di xms138/wallet. Dompet slot kosong pada akses awal. Eksekusi server sintetis dengan ID alokasi sama dua kali menghasilkan saldo 25 dan satu entri, tanpa mengubah data lama. Jam V154 menerima satu HTTP 400 yang sudah diperbaiki pada V155. Tidak ada kegagalan akses RTDB V155. Uji terpisah dari pemasangan signed. Belum menguji akun pemilik, perangkat fisik atau gabungan proses upgrade signed dan login Firebase.

## M37 · dua paket untuk uji privat

Kandidat signed menggunakan sertifikat V154 yang diperiksa di runner. Paket reguler io.github.xionmansit.twa khusus uji upgrade. Varian **Private Beta** memiliki suffix .test, nama XMS Bingo Beta, debuggable false dan data aplikasi terpisah. Jangan memasang varian ini untuk migrasi V154. Bila aplikasi debug .test sudah ada dengan penanda tangan berbeda, Android akan menolak penggantian. Gunakan perangkat atau profil uji terpisah. Jangan hapus data pengguna.

Periksa kedua bundel aset dengan verify-android.py. Uji instalasi secara terpisah di AVD tanpa jaringan. Pembaruan resmi dari aplikasi dibatasi ke paket reguler. Arsip workflow privat dienkripsi CMS dengan sertifikat pengiriman lama dan sertifikat transport sementara untuk pengiriman lokal yang diminta pemilik. Sertifikat transport hanya berisi kunci publik, terpisah dari penanda tangan Android. Hapus sertifikat transport sementara dari branch setelah penyerahan lokal. Tidak ada rilis GitHub, publikasi, perubahan main atau penulisan Firebase produksi.
