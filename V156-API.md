# Kontrak data dan otorisasi V156

Firebase sumber data resmi. Sheets dan Apps Script hanya untuk cadangan atau laporan. Tidak menyimpan token, kredensial, atau data pemain yang tidak diperlukan. Sinkronisasi satu arah dari ekspor terenkripsi. Pemulihan mengimpor ke lingkungan terisolasi, memeriksa manifest dan hash, lalu melakukan rekonsiliasi dalam mode baca saja. Data produksi memerlukan persetujuan pemilik.

| Aksi | Sumber tepercaya | Data dan syarat |
|---|---|---|
| Pemberian koin | Admin terverifikasi | ID permintaan, daftar UID hasil resolusi username server, jumlah bulat positif, preview, konfirmasi, audit dan commit atomik |
| Pengembalian | Pemilik UID | ID permintaan, jumlah bulat positif dan tujuan admin sah yang ditetapkan server |
| Spin | Mesin server | ID permintaan, ID tema dan versi paytable. Hasil server dan saldo direkam bersama. Klien memakai ID sama untuk rekonsiliasi |
| EXP | Hasil pertandingan resmi | ID hasil server, versi aturan, judul, jenis pertandingan, tingkat AI bila berlaku, hasil dan UID peserta. Tanpa penulisan hadiah dari klien |
| Koreksi EXP | Admin terverifikasi | ID tindakan dan alasan, jumlah sebelum dan setelah, audit. Idempotensi terpisah dari penghargaan biasa |

Kunci transaksi diterapkan bersama UID aktor, jenis operasi dan sidik permintaan. Permintaan ulang identik mengembalikan hasil resmi. ID yang sama dengan masukan berbeda ditolak. Penulisan lintas UID memerlukan otorisasi server. Gunakan transaksi untuk saldo, hasil, audit dan catatan idempotensi. Tolak jumlah negatif atau overflow. Simpan data V154/V155 secara terpisah. Peningkatan level, hadiah kosmetik, paytable final, batas batch dan sinkronisasi cadangan menunggu parameter dan uji.

Untuk EXP gunakan representasi bilangan bulat per seperempat poin agar pengali AI tidak memerlukan pembulatan. Contoh menang Catur pada tingkat Mudah bernilai 80 unit seperempat poin, setara 20 EXP. Kekalahan Bingo manusia bernilai 60 unit, setara 15 EXP. Saldo lama sebaiknya diimpor hanya setelah tipe, satuan, dan asalnya diverifikasi. Pertandingan AI lokal tidak dapat membuktikan hasil resmi secara mandiri. Kunci penerbitan sampai rekonstruksi langkah di server, kontrol sesi, dan integritas memenuhi syarat. Kurva level belum final.

Saat verifikasi tepercaya tidak tersedia, nonaktifkan transaksi resmi dan akses saldo yang berwenang mengubah data. Tidak ada fallback offline, klasifikasi biaya Rp0, atau bonus otomatis saldo. Kontrak ini belum diaktifkan di produksi.

Implementasi awal ada di `functions/experience156.js`. Fungsi perhitungan murni memakai hasil yang dinormalisasi server. Mode multiplayer membayar penuh, enam permainan papan dapat memakai empat pengali AI, dan quit bernilai nol. Fungsi jenjang mencakup level 1–100. Modul belum dipanggil oleh endpoint. Penulisan ledger, deduplikasi hasil dan kurva level masih terbuka. [Uji](evidence/v156-experience.txt)
