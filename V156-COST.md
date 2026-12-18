# Kelayakan Rp0 V156

## Status kandidat

Auth dan Realtime Database telah digunakan pada proyek demo untuk dua Bingo dan uji akun. Mesin spin, pemberian dan pengembalian koin, ledger serta penyelesaian EXP V156 masih berupa layanan internal yang diuji di emulator. `functions/index.js` pada kandidat hanya mengekspor endpoint warisan. Konfigurasi kandidat menahan slot dan ranking resmi.

Firebase mensyaratkan Blaze untuk mendeploy Cloud Functions. Kuota tanpa biaya pada Blaze tidak menjamin tagihan nol. Spark membatasi Realtime Database ke 100 koneksi serentak, termasuk koneksi dari fitur lain yang membuka listener. Runtime harus memisahkan akun yang login dari jumlah koneksi aktif. [Cloud Functions](https://firebase.google.com/docs/functions/get-started) · [Batas RTDB](https://firebase.google.com/docs/database/usage/limits)

## Estimasi transaksi slot kandidat

Perhitungan ini berasal dari jalur kode transaksi pada `functions/slot-settle156.js`. Ini menghitung akses dokumen logis pada jalur sukses tanpa retry internal, terpisah dari pengukuran tagihan. Admin grant, return, rekonsiliasi, Auth dan RTDB tidak tercakup dalam perhitungan Firestore.

| Operasi | Baca dokumen Firestore | Tulis dokumen Firestore |
|---|---:|---:|
| Satu spin baru | 5 | 4 |
| Ulang ID spin yang sudah resmi | 1 | 0 |
| Cari tanda terima untuk pemulihan | 1 | 0 |

Lima bacaan pada spin baru mencakup tanda terima, kontrol global, kontrol akun, wallet dan status tema. Empat penulisan mencakup wallet, status tema, entri ledger dan tanda terima. Pada asumsi 1.000 spin baru, 100 replay dan 100 rekonsiliasi per hari, jalur tersebut menghasilkan sekitar 5.200 pembacaan dan 4.000 penulisan dokumen logis per hari. Retry transaksi, operasi lain, ukuran respons, koneksi serta latensi memerlukan pengukuran terpisah.

## Gerbang rilis

Backend tepercaya dalam target Rp0 belum terverifikasi. Deployment Blaze belum disetujui. Pertahankan fitur resmi terkunci sampai lingkungan nonproduksi yang disetujui membuktikan model biaya, isolasi akun, penggunaan kuota, autentikasi dan pemulihan. Uji paket APK dan Firebase Emulator tetap memakai data sintetis. [Checklist rilis](V156-RELEASE-CHECKLIST.md)

## Uji ketahanan awal

Smoke Chromium pada aset kandidat berjalan 61 detik. Selama uji, 289 papan dibuka dan ditutup pada tingkat Extreme, 49 balasan Catur tuntas, dan tidak ada error JavaScript yang tidak tertangani. Setelah garbage collection, heap terukur berubah dari 8.394.340 ke 9.022.500 byte dan listener dari 369 ke 406. Dua pengambilan sampel ini belum cukup untuk menyimpulkan tren kebocoran memori. Uji memakai satu sesi sintetis tanpa transport backend dan belum mengukur FPS Android, termal, baterai atau soak jangka panjang. [Bukti smoke](evidence/v156-soak-smoke.txt)

Empat pertandingan sintetis (Gaple, Perang Kapal, Sambung Kotak, Catur) pada dua sesi Chromium mencatat 642 permintaan RTDB sukses, terdiri dari 493 baca dan 149 tulis. Payload JSON gabungan 350.269 byte dan rerata permintaan 106 ms. Ini mencakup lalu lintas startup dan polling pada emulator lokal, sebelum pelepasan aplikasi. Angka latensi ini mencakup lingkungan uji Chromium dan RTDB Emulator, sehingga belum menjadi tolok ukur jaringan atau tagihan produksi. [Bukti lalu lintas papan](evidence/v156-board-rooms.txt)
