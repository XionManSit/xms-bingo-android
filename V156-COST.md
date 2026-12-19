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

## Perbandingan polling dan SSE

Empat konteks Chromium mengulang beban yang sama dengan kartu sintetis, lima undian Bingo 75, 20 undian Bingo Multiplayer, dan satu sambung ulang per judul. Polling mencatat 276 permintaan REST sukses (209 baca, 67 tulis), 115.782 byte JSON, dan rerata 157 ms. SSE mencatat 232 permintaan REST (162 baca, 70 tulis), 84.081 byte JSON, dan rerata 196 ms. Tujuh koneksi stream menambah 42.231 byte, sehingga total payload SSE di sampel ini 126.312 byte. Sampel mengurangi permintaan REST sekitar 16% dengan payload gabungan sekitar 9% lebih besar. Cakupan byte mencakup isi pesan dan mengabaikan header, TLS dan overhead jaringan. Ini pengukuran emulator lokal dan tanpa kesimpulan biaya produksi. [Bukti lalu lintas Bingo](evidence/v156-bingo-traffic.txt)

## Soak kandidat

Soak Chromium GitHub Actions berjalan 1.800 detik pada sumber APK signed terbaru. Uji membuka 14.576 papan AI dan menyelesaikan 2.430 balasan Catur, dengan nol error tak tertangani dan tanpa papan tertinggal. Heap setelah garbage collection berubah dari 7.118.316 menjadi 8.118.328 byte dan listener dari 366 menjadi 430. Dua sampel belum menunjukkan tren pertumbuhan. FPS, penggunaan RAM sistem, termal, dan baterai Android tetap perlu diukur. [Bukti 30 menit](evidence/v156-soak-30m.txt)

## Beban sintetis lima tema

Lima akun mengirim 30 ID spin unik, masing-masing dua permintaan bersamaan. Total ada 60 panggilan logis spin, 30 pembacaan tanda terima milik sendiri dan 30 pemeriksaan isolasi UID. Emulator mengembalikan 503 akibat lock timeout pada percobaan pertama. Uji ulang dengan pemulihan berdasarkan ID mencatat satu 503 dan memverifikasi 30 tanda terima serta 30 entri spin, tanpa duplikasi. P95 penyelesaian dua kelompok permintaan yang berlomba tercatat 3.785 dan 5.433 ms. P95 pembacaan tanda terima tercatat 73 ms. Sampel mencakup Auth, RTDB, Firestore, loopback dan waktu tunggu pemulihan. Angka JSON mewakili permintaan dan hasil logis yang sukses pada tiga kelompok, tanpa header, permintaan lintas UID, atau lalu lintas pemulihan tambahan. Angka emulator belum cukup untuk menyatakan latensi atau biaya produksi. [Bukti lima tema](evidence/v156-demo-slot-load.txt)

### Penggabungan spin identik yang masih diproses

Satu proses HTTP demo memakai pekerjaan Firestore yang sama untuk permintaan spin bersamaan dengan token sesi dan body identik. Otorisasi tetap dievaluasi untuk setiap pemanggil. Peta sementara dibatasi 128 entri dan segera dibersihkan setelah proses selesai. Firestore tetap memegang idempotensi lintas proses dan riwayat transaksi.

Uji ulang memakai lima akun, 30 ID spin unik dan maksimum 10 permintaan spin bersamaan. Tiga puluh duplikat digabungkan dan semua saldo akhir cocok dengan ledger. Kedua kelompok mencatat P95 312 ms, dibanding 3.785 dan 5.433 ms pada sampel emulator sebelumnya. P95 rekonsiliasi tercatat 206 ms, dibanding 73 ms sebelumnya. Tidak ada respons 503 pada uji ulang ini. Kedua sampel berjalan terpisah dan hasilnya belum menentukan latensi atau biaya produksi. [Bukti](evidence/v156-demo-slot-coalesced.txt)
