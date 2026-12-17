# Bukti uji V155

1. Verifikasi git ls-remote untuk main dan v15401. git status bersih saat mulai. node tools/v153-game-smoke.cjs memeriksa 21 pertandingan deterministik lokal V154. Belum menguji Android V155.

### 02 · Navigasi dan komponen bersama
tools/v155-ui.cjs pada Chromium tanpa akses luar lulus pada lebar 320, 390 dan 800. Lima tab aktif bergantian dan tersembunyi setelah keluar. Chat dan profil masih membuka fitur lama. Tombol Android belum diuji.

### 03 · Profil digital, chat global dan kendali admin
Chromium terisolasi pada 320/390/800 lulus navigasi, QR terdekode, penggantian avatar, 1 permintaan saat ketuk ganda dan pemeriksaan admin dengan fixture. Pemeriksaan admin memakai fixture. Konfigurasi belum dapat ditulis ke produksi. Identitas QR bersifat publik.

### 04 · Ledger transaksi poin dan Rules
RTDB lokal lulus 17 operasi diizinkan, 32 ditolak, balapan dua penulis hanya satu berhasil. Rules dan ledger identik dengan salinan uji. Uji UI pengembalian dan empat jalur untuk dua penerima lulus. Pemilih tombol konfirmasi pada uji semula ambigu. Diperbaiki dengan role button. Produksi tidak disentuh dan belum memiliki Rules V155.

### 05 · Lima teka-teki putar dan kode tantangan
node tools/v155-arcade.cjs lulus 5.000 susunan, keunikan prefiks dan replay. Chromium tools/v155-arcade-ui.cjs lulus filter 26/5, kode, aturan, petunjuk, ulang, solusi, papan baru dan keluar pada lima game 844×390. Simbol sementara untuk uji mekanik. Kode papan dapat dibagikan, tidak memesan room online. Format arcade gratis sesuai audit. RTP, Bet, saldo game dan hadiah tidak berlaku.

### 06 · Simbol Blender, atlas dan efek arcade
Blender Cycles dan sharp menghasilkan 15 WebP 512538 byte. node --check kedua modul. Chromium tools/v155-arcade-ui.cjs lulus 5 akhir permainan, termasuk ukuran viewport dan tanpa galat JavaScript. Model teratai dan overflow panorama diperbaiki lalu diuji ulang. Getar fisik dan mutu audio memerlukan perangkat.
