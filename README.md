# XMS Bingo V155 · Ultimate Luxury Gaming Edition

Kandidat `v155-ultimate-luxury-candidate`, versi 1.55.0 (15501), basis [V154 resmi](https://github.com/XionManSit/xms-bingo-android/releases/tag/v15401). Mulai dari [checkpoint](V155-PROGRESS.md), [langkah berikutnya](V155-NEXT.md), [laporan pengujian](V155-TEST-REPORT.md) dan [checklist](V155-RELEASE-CHECKLIST.md).

## Permainan dan kompatibilitas

21 permainan lama tetap memakai kode room dan sistem statistik yang sama. Lima tambahan adalah teka-teki putar simbol gratis berdasarkan [audit distribusi](V155-AUDIT.md). Pilih Game → Arcade atau gunakan latihan offline. Putar kolom sampai setiap simbol utama menempati kotak emas. Kode tantangan membagikan pola lokal. Poin apresiasi admin terpisah dari skor. Baca [batas keamanan](V155-SECURITY.md) sebelum menilai kelayakan penerapan Rules.

## Paket

Gunakan Node 22 atau lebih baru dan jalankan dari direktori proyek.

```sh
npm install
npm run prepare:spark
npm run prepare:embedded
```

- `web-spark/` berisi klien web statis. Gunakan direktori keluaran kosong. Untuk memilih tujuan lain jalankan `node tools/prepare-web154.cjs <direktori-kosong>`. Sajikan sebagai situs statis lewat HTTPS atau localhost. Service worker mengisi cache saat kunjungan awal yang berhasil. Latihan bot dan grafis dapat dipakai offline setelah cache terisi.
- `www/` berisi klien Capacitor dengan SDK Firebase dan bitmap lokal. Perintah persiapan membuat ulang direktori ini. Jalankan `npm run android:add` pada proyek baru lalu `npm run android:sync`. Pembuatan APK memerlukan Android SDK dan konfigurasi build. Pembaruan di atas APK V153 memerlukan sertifikat rilis asli. Kunci pribadi tidak ada di sini.
- Klien reguler menggunakan konfigurasi Firebase yang sudah ada. Login, sinkronisasi, statistik dan permainan antarperangkat perlu koneksi. Gunakan pengujian terisolasi di bawah untuk mencoba tanpa akun produksi. Berkas `database.rules.json` identik dengan V153. Pembuatan QR undangan berjalan lokal.

## Visual dan sumber model

- Sistem antarmuka terpusat berada di xms-155.js dan xms-155.css. Modul social155, ledger155 dan arcade155 memisahkan UI akun, transaksi dan permainan lokal.
- Untuk mereproduksi 25 model asli dan 15 WebP gunakan Blender 4.3 serta sharp. Hasil akhir sudah disertakan di repositori.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/v155-studio.py -- /tmp/xms-arcade
node tools/v155-art.cjs /tmp/xms-arcade
```


- `xms-154.js` dan `xms-154.css` mengatur komponen layar, ikon SVG, struktur papan dan tata letak responsif. `xms-142.js` memilih gambar per objek. `xms-motion144.js` membatasi animasi dan partikel menurut pengaturan perangkat.
- `xms-art143.js` adalah tabel aset V154 dengan nama berkas yang dipertahankan untuk kompatibilitas. Sampul WebP 576 × 324, ikon, figur catur, pion, bola dan keping tertanam di sini. Ilustrasi halaman menggunakan `lux-*.webp`. Semua disertakan dalam kedua paket tanpa Firebase Storage.
- Blender 4.3 dapat membuat ulang bola Bingo dan keping dari geometri, bahan dan pencahayaan dalam proyek. Untuk memutakhirkan tabel aset dari hasil render jalankan kedua perintah berikut. Langkah ini opsional karena hasilnya sudah disertakan.

```sh
blender --background --factory-startup --python tools/v154-studio.py -- /tmp/xms-models
node tools/v154-pack-models.cjs /tmp/xms-models
```

## Uji regresi lokal

Perintah yang masih memakai nama V153 mempertahankan pengujian regresi dari basis tersebut. Siapkan browser Chromium Playwright untuk pengujian visual. Skrip V154 juga menerima variabel `XMS_CHROMIUM_PATH`. Uji QR menggunakan modul Python ReportLab.

```sh
node tools/v153-game-smoke.cjs
node tools/v153-presence-test.cjs
node tools/v153-transaction-test.cjs
python3 tools/v154-qr-test.py
npm install --no-save playwright
npx playwright install chromium
node tools/v153-browser-smoke.cjs
node tools/v154-embedded.cjs
node tools/v154-visual-qa.cjs
node tools/v155-arcade.cjs
node tools/v155-ui.cjs
node tools/v155-arcade-ui.cjs
node tools/v155-shell.cjs
node tools/v155-navigation.cjs
node tools/v155-admin-controls.cjs
node tools/v155-player-controls.cjs
```

Untuk memeriksa peningkatan versi gunakan `node tools/v153-storage-test.cjs <sumber-v154>` setelah menyiapkan www pada kedua versi. Jalankan `node tools/v154-spark-upgrade.cjs <web-v154> web-spark` untuk memeriksa penggantian cache. Tangkapan layar berada di `qa-v154/`. Skrip visual memakai data simulasi dan memblokir akses jarak jauh.

Pengujian Rules terpisah memakai Firebase Realtime Database Emulator di 127.0.0.1 port 9000 dan proyek demo. Di salinan pengujian dengan `firebase@10.12.2` dan `@firebase/rules-unit-testing@3.0.4`, jalankan `node tools/v153-emulator-test.cjs` dan `node tools/v153-migration-test.cjs` setelah emulator siap. Gunakan satu instalasi SDK yang sama untuk kedua modul. Uji migrasi menyimulasikan Auth dan bagian antarmuka.

Sertakan `node tools/v155-emulator.cjs` dalam sesi emulator yang sama. Atur `XMS_CHROMIUM_PATH` jika memakai Chromium sistem. Gunakan keluaran terpisah untuk setiap rangkaian tangkapan layar.

## Verifikasi kandidat

Workflow V155 memakai penanda terpisah untuk verifikasi upgrade dan uji gameplay terisolasi. Sertifikat publik pengiriman hanya digunakan untuk menyegel hasil pengujian. Kunci privat penerima berada di luar Git. Untuk siklus baru siapkan sertifikat penerima yang sesuai sebelum memicu build.

Alur produksi lama dan publish-update.py masih khusus V154. Jangan aktifkan alur itu untuk kandidat. Persetujuan pemilik diperlukan sebelum perubahan produksi dan publikasi. Lihat [bukti upgrade](V155-UPGRADE.md) serta [pengukuran](V155-PERFORMANCE.md).
