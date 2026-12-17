# Bukti pembaruan Android V154 ke V155
> Bukti sementara untuk APK pertama. APK ini ditarik dari paket kandidat setelah kegagalan visual di WebView. Tunggu bukti APK pengganti sebelum memakai hasil ini.

[Verifikasi APK bertanda tangan](https://github.com/XionManSit/xms-bingo-android/actions/runs/50076812356/job/154386587555) lulus pada Android Emulator API 35, x86_64. Commit sumber APK [fb05c50](https://github.com/XionManSit/xms-bingo-android/commit/fb05c50eb119c8010fe46de18163ccd2c041702a). Pekerjaan uji gameplay terpisah pada eksekusi awal berhenti karena proses emulator Linux mengalami segmentation fault. Lihat [laporan uji](V155-TEST-REPORT.md) untuk hasil pengulangan.

| Pemeriksaan | V154 resmi | Kandidat V155 |
|---|---|---|
| Identitas | io.github.xionmansit.twa | io.github.xionmansit.twa |
| Versi | 1.54.0 (15401) | 1.55.0 (15501) |
| Ukuran | 8.358.095 byte | 8.893.368 byte |
| Instalasi API 35 | Berhasil | Pembaruan di atas V154 berhasil |
| Suara | Diubah dari ON ke OFF | Tetap OFF setelah mulai ulang |
| Instalasi | Dicatat sebelum pembaruan | UID, waktu instalasi pertama dan direktori data sama |

- SHA-256 APK [V154](https://github.com/XionManSit/xms-bingo-android/releases/tag/v15401) `f9725d152af8f4cdc8b5f237e5232313114e692f912b45f815daa80623086719`
- SHA-256 APK kandidat `834819103e8d282cfbec4dd372a316aaaa98be392c0d0b8b3c545b35b0d59e71`
- SHA-256 sertifikat keduanya `2d5838f43914a65b983e7938fd5ac67f023ef6339289d9fe9e151cae1d087c87`

GitHub Actions memeriksa sertifikat melalui apksigner, identitas melalui aapt, mematikan jaringan, memasang V154, mengganti preferensi melalui antarmuka, lalu menjalankan `adb install -r` dan memeriksa ulang data paket. Arsip hasil uji dienkripsi sebelum dikirim ke penyimpanan artefak. Verifikasi lokal pascaunduh mencocokkan sertifikat pada blok penandatanganan v2, ukuran dan hash APK serta isi 97 berkas terhadap www. Tidak ada alamat server jarak jauh pada konfigurasi Capacitor.

## Penyimpanan dan akun

Chromium mempertahankan 12 entri penyimpanan setelah pergantian paket web. Pemulihan preferensi V154 berhasil pada restart kedua. Uji cache Spark mempertahankan lima preferensi, mengganti cache V154 dan memuat seluruh atlas, panorama dan sampul dalam keadaan offline. Emulator database menguji 10 variasi migrasi dengan data sintetis dan simulasi Firebase Auth.

Pengujian hanya menjamin kondisi yang teramati. Tidak ada pengujian dengan akun pemain sungguhan, verifikasi migrasi setiap data cloud, pengujian perangkat fisik atau pengujian setiap versi Android. APK kandidat memakai paket serta sertifikat resmi. Memasangnya pada perangkat utama dapat memperbarui aplikasi lama dan membatasi pemasangan kembali V154. Gunakan perangkat uji terisolasi.
