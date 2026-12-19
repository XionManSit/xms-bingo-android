# XMS Bingo V156 · 1.56.0 (15601)

Kandidat privat. Kode sumber APK signed `8c6a4acfb3dc89736ed8046563aeca3bdab4b8ce`. [Build dan bukti upgrade](evidence/v156-signed-upgrade-latest.txt)

## Perubahan kandidat

- Katalog aktif berisi Bingo 75, Bingo Multiplayer, enam permainan papan, dan lima kartu slot baru dengan akses terkunci. Identitas judul lama tetap tersimpan sebagai data historis.
- Login dan koneksi wajib. Kedua Bingo lulus pertandingan dan sambung ulang dengan akun sintetis di Firebase Emulator melalui polling dan SSE.
- Enam permainan papan menawarkan empat tingkat AI lokal. Pertandingan Catur dan Sambung Kotak dengan penyelesaian EXP lulus pada layanan internal emulator.
- Lima slot memiliki prototipe bonus berbeda. Aturan Scatter dan Free Spin, simulasi probabilitas, transaksi ledger dan pemulihan hasil diuji di lingkungan terisolasi. Tiga puluh putaran unik untuk lima tema lulus rekonsiliasi melalui HTTP demo. Pengaktifan ekonomi slot masih menunggu backend tepercaya.
- Identitas APK, 113 aset lokal, dan Force Update diperiksa pada kandidat. Upgrade offline V154 ke V156 dengan sertifikat asli mempertahankan UID Android, waktu pemasangan, direktori data, dan suara OFF setelah aplikasi dibuka ulang.
- Royal Obsidian Gold dan Galactic Sapphire Diamond tersedia di enam layar. Warna semantik dan indikator online di tengah atas lulus Chromium.
- Cadangan lokal terenkripsi tetap tercakup. Smart Restore menyiapkan arsip sintetis di Firestore Emulator, memeriksa ulang ledger, dan menolak potongan yang berubah. Google Apps Script dan Sheets ditunda.
- Satu akun sintetis mempertahankan UID Firebase Emulator, profil, statistik, saldo lama dan preferensi saat berpindah dari aset V154 atau V155 ke V156 di Chromium.

## Bukti rilis yang masih terbuka

Pemasangan pada HP fisik, pengukuran performa Android, verifikasi native akun dan ledger, serta kelayakan backend tepercaya dalam target Rp0. [Checklist rilis](V156-RELEASE-CHECKLIST.md)
