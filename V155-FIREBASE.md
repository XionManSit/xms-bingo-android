# Penggunaan Firebase dan beban sintetis · M27

## Perbandingan query ranking

Jalankan `node tools/v155-firebase-usage.cjs` di emulator baru dengan project demo-xms-v155, Auth dan Database aktif. Uji membaca jalur query langsung dari 09g dan kandidat. Satu UID terautentikasi, 1.500 profil sintetis, skor berbeda, satu permintaan pemanasan per versi dan 20 per versi bergantian. Hasil 15 besar identik di setiap percobaan. Ukuran di bawah adalah isi JSON tanpa kompresi, tanpa header atau overhead TLS. Uji tidak memodelkan tie-break lebih dari 50 pemain dengan jumlah kemenangan sama.

| Metrik | 09g | M26 |
|---|---:|---:|
| Permintaan GET | 20 | 20 |
| Baris per GET | 1.500 | 50 |
| Penulisan selama sampel | 0 | 0 |
| Listener aktif selama query | 0 | 0 |
| Respons per tampilan | 141.783 B | 4.901 B |
| Latensi p50 | 16,10 ms | 16,46 ms |
| Latensi p95 | 59,68 ms | 31,53 ms |
| Estimasi data per 30.000 tampilan | 4,25349 GB | 0,14703 GB |

Jumlah data turun sekitar 96,54 persen. Asumsi 1.000 tampilan per hari selama 30 hari. Pada contoh tarif marginal hipotetis Rp15.000 per GB tanpa kuota gratis, hasilnya Rp63.802 dan Rp2.205. Ini simulasi sensitivitas. Biaya aktual dipengaruhi kuota, tarif, protokol, wilayah dan layanan lain. Sasaran Rp0 dipertahankan dengan pengujian lokal. Tidak ada penagihan atau aktivasi backend dalam pengujian ini.

## Beban transaksi Firestore

Jalankan `node tools/v155-load.cjs` pada emulator Firestore kosong di proyek demo yang sama. Sepuluh pemain serentak, satu grant per pemain, 25 spin dengan jeda 800 ms per pemain, lima replay dan satu pengembalian per pemain. Sebanyak 320 pemanggilan execute, 270 perubahan unik dan 50 balasan idempoten. Seluruh dompet dan statistik agregat lima game cocok. Waktu 21,177 detik, p50 30 ms, p95 217 ms, maksimum 478 ms. RSS puncak klien Node 166.016 KiB.

Pencatatan di batas transaksi mengukur 910 pembacaan dan 1.080 penulisan dokumen berhasil. Tidak ada retry internal pada sampel ini. Permintaan dan jawaban JSON berjumlah 193.634 byte. Tidak ada listener. Per 100 sesi beban yang identik, perkirakan 91.000 pembacaan dan 108.000 penulisan inti. Tambahkan biaya otorisasi, pembatas laju, audit, transport, RTDB, komputasi dan penyimpanan saat menyusun anggaran layanan. Pengujian ledger tidak memanggil HTTP. Bukti HTTP sebelumnya diuji terpisah. Tidak ada layanan spin sebanding pada 09g.

[Data mentah](evidence/v155-m27.txt). Emulator tidak membuktikan kapasitas produksi. Dokumen agregat bersama perlu dipantau sebelum meningkatkan skala.

## R18 · biaya pemeriksaan Force Update

[Uji tambahan](evidence/v155-policy-usage.txt) memakai Auth dan RTDB Emulator, pengguna yang sama, 30 validasi berpasangan dengan urutan bergantian setelah pemanasan. Jalankan node tools/v155-policy-usage.cjs pada demo-xms-v155 yang kosong. Durasi mencakup pembacaan paralel. Pengukuran hanya mencakup validasi pemain aktif.

| Pemeriksaan | GET | Tulis | Listener | B per validasi | p50 ms | p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| Identitas | 30 | 0 | 0 | 56 | 12,93 | 34,54 |
| Identitas dan batas versi | 60 | 0 | 0 | 146 | 15,25 | 57,02 |

Tambahan 90 B isi respons dan satu pembacaan setiap validasi. Contoh 1.000 sesi per hari selama 30 hari, masing-masing 60 menit tanpa gangguan dengan pemeriksaan awal dan interval 55 detik, menghasilkan sekitar 66 pemeriksaan per sesi atau 1.980.000 GET tambahan. Total tambahan 178,2 MB. Pada asumsi marginal hipotetis Rp15.000 per GB yang sama, selisih Rp2.673 sebelum kuota. Belum mencakup protokol, TLS, penulisan kebijakan admin, koneksi ulang, validasi endpoint server dan aktivitas lain. Setiap panggilan handler tepercaya membutuhkan pembacaan tambahan agar kebijakan diperiksa sebelum transaksi. Tidak ada polling per frame atau pengiriman proses AI.
