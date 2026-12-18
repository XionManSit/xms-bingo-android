# Slot simulasi V156

Lima tema sudah tampil terkunci di katalog. Modul internal `functions/slot-bonus156.js` menguji perubahan simbol dari peristiwa sintetis yang disediakan pemanggil tepercaya. Pembayaran, RNG, probabilitas, durasi bonus resmi dan ledger belum dihubungkan. Nilai di bawah dipilih untuk menguji mekanisme kandidat dan bisa berubah saat matematika RTP dan tabel hadiah ditetapkan.

| Tema | Peristiwa uji |
|---|---|
| Zeus | Petir memberi pengali 2, 3, atau 5. Simbol tetap sama |
| Aztec | Ubah satu jenis simbol biasa menjadi jenis biasa lain tanpa mengganti Scatter atau Wild |
| Kipas | Isi satu kolom dengan Wild dan pertahankan Scatter |
| Naga | Wild bergerak satu kolom dan dapat bertahan sampai tiga putaran |
| Phoenix | Ganti petak simbol biasa yang ditandai dengan simbol biasa lain |

Uji lokal memeriksa perubahan per tema, pelestarian Scatter, masa berlaku Naga, dan delapan input tidak sah. Uji tidak mengukur RTP dan tidak menulis saldo. Endpoint resmi tetap terkunci. Jangan memakai peristiwa hasil dari browser sebagai sumber resmi. Sebelum mengaktifkan, tetapkan distribusi simbol, versi tabel hadiah, biaya putaran, idempotensi dan pemulihan, lalu ukur RTP simulasi masing-masing tema dan verifikasi konsistensi ledger.

## Studi awal matematika T04b

Jalankan `node tools/v156-slot-math.cjs`. Model uji memakai kotak 3 × 3, satu payline tengah, bobot simbol tetap, biaya virtual 10, Wild sebagai pengganti dan Scatter sebagai simbol tanpa pembayaran pada payline itu. Event bonus berasal dari sampler sintetis. Kalibrasi menggunakan 300.000 putaran per tema dengan target RTP 95%. Validasi menggunakan seed berbeda dan 1.000.000 putaran tambahan per tema. RTP dihitung dari total hadiah dibagi total biaya putaran. Frekuensi hadiah menghitung semua putaran dengan pembayaran positif.

| Tema | RTP validasi | Frekuensi hadiah | Frekuensi bonus | Hadiah terbesar teramati |
|---|---:|---:|---:|---:|
| Zeus | 96,037% | 2,649% | 4,003% | 3.086 |
| Aztec | 95,946% | 2,712% | 6,040% | 825 |
| Kipas | 94,676% | 2,903% | 2,009% | 758 |
| Naga | 96,215% | 2,901% | 5,768% | 769 |
| Phoenix | 96,821% | 2,625% | 5,015% | 859 |

Hasil ini menggambarkan model satu payline. Frekuensi hadiah rendah dan pembayaran Zeus paling tinggi pada sampel ini. Naga membawa keadaan Wild antarputaran, sehingga frekuensi bonusnya mencakup putaran lanjutan. Paytable final memerlukan keputusan tentang volatilitas, batas hadiah, payline tambahan serta Scatter dan Free Spin. Sampler ber-seed dipakai khusus untuk reproduksi tes lokal. Katalog tetap terkunci sambil menunggu RNG resmi, penyelesaian atomik dan pengujian ledger. [Bukti simulasi](evidence/v156-slot-math.txt)
