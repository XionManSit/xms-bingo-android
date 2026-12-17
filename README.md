# XMS Bingo V154 · Luxury Gaming & UI Experience Edition

Kandidat lokal `v154-visual-modern`, versi 1.54.0 (15401). Basis V153 berasal dari `2cf5a4b` setelah rilis resmi [v15301](https://github.com/XionManSit/xms-bingo-android/releases/tag/v15301). Identitas paket tetap `io.github.xionmansit.twa`. Penanda rilis bernilai `publish: false`. Cabang ini belum mendapat persetujuan untuk publikasi APK atau perubahan Firebase produksi.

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
```

Untuk memeriksa peningkatan versi gunakan `node tools/v153-storage-test.cjs <sumber-v153>` setelah menyiapkan www pada kedua versi. Jalankan `node tools/v154-spark-upgrade.cjs <web-v153> web-spark` untuk memeriksa penggantian cache. Tangkapan layar berada di `qa-v154/`. Skrip visual memakai data simulasi dan memblokir akses jarak jauh.

Pengujian Rules terpisah memakai Firebase Realtime Database Emulator di 127.0.0.1 port 9000 dan proyek demo. Di salinan pengujian dengan `firebase@10.12.2` dan `@firebase/rules-unit-testing@3.0.4`, jalankan `node tools/v153-emulator-test.cjs` dan `node tools/v153-migration-test.cjs` setelah emulator siap. Gunakan satu instalasi SDK yang sama untuk kedua modul. Uji migrasi menyimulasikan Auth dan bagian antarmuka.

## Batas verifikasi

Uji lokal mencakup mesin permainan, tampilan web dan isi proyek Capacitor. Verifikasi sertifikat dan instalasi pembaruan V153 ke V154, pertandingan dua perangkat, login sungguhan serta pengukuran RAM dan baterai pada perangkat fisik masih diperlukan sebelum keputusan Gold Master. Dokumen dan alur kerja bernama versi lama merupakan catatan atau alat versi terkait.
