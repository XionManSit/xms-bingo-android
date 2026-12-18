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

## Aturan kandidat Scatter dan Free Spin T04c

Pada putaran berbiaya virtual, tiga Scatter di mana pun pada kotak 3 × 3 memberi tiga putaran gratis, empat memberi empat, dan lima atau lebih memberi lima. Putaran gratis memakai satu sisa dan tidak menambah sisa baru. Dengan sembilan petak independen dan peluang Scatter 3% per petak dari model T04b, peluang pemicu pada putaran berbiaya virtual adalah 0,197959%, dihitung dari distribusi binomial. Rata-rata anugerah adalah sekitar 0,006032 putaran gratis per putaran berbiaya virtual. Bonus tema T04a mempertahankan Scatter pada petak aslinya.

Fungsi internal menghitung perubahan keadaan untuk satu hasil. Aktivasi memerlukan perhitungan ulang RTP yang memasukkan hadiah putaran gratis serta transaksi yang menyimpan sisa, hasil dan saldo secara atomik. Resume perlu mengambil sisa resmi tanpa memulai putaran otomatis. Bukti lokal mencakup seluruh kombinasi jumlah Scatter dan sisa 0–5, termasuk batas maksimum dan pencegahan pemicu ulang. [Hasil uji](evidence/v156-free-spin.txt)

## RTP dengan Free Spin T04d

Jalankan `node tools/v156-slot-math.cjs --free-spins`. Model menyesuaikan skala hadiah tiap tema menggunakan 300.000 putaran berbiaya virtual, lalu menguji skala itu dengan satu juta putaran berbiaya virtual per tema dan seed validasi terpisah. Putaran gratis turut membayar hadiah dan tidak menambah denominator biaya. Simulasi menyelesaikan semua putaran gratis yang dihasilkan. Kolom kontribusi menunjukkan bagian RTP total yang berasal dari hadiah putaran gratis, dalam poin persentase.

| Tema | Free Spin terpicu | Putaran gratis diselesaikan | RTP total | Kontribusi Free Spin |
|---|---:|---:|---:|---:|
| Zeus | 1.978 | 6.039 | 96,061% | 0,518 |
| Aztec | 1.965 | 5.984 | 96,045% | 0,534 |
| Kipas | 1.977 | 6.020 | 94,681% | 0,502 |
| Naga | 2.021 | 6.161 | 96,287% | 0,498 |
| Phoenix | 1.972 | 6.010 | 96,758% | 0,635 |

Frekuensi pemicu terukur 0,1965%–0,2021%, dekat dengan perhitungan 0,197959%. Ini hasil model satu payline yang dikalibrasi kembali, sehingga perbandingan langsung terhadap RTP T04b juga mencakup perubahan skala hadiah. Tabel resmi masih menunggu batas hadiah, evaluasi volatilitas, dan penyelesaian server. [Bukti simulasi dan regresi](evidence/v156-slot-math-free.txt)

## Model kandidat yang dipakai bersama

Modul internal `functions/slot-model156.js` memakai bobot, bonus, dan skala T04d. Simulasi dengan seed uji mereproduksi seluruh hasil sebelumnya. Jalur internal kandidat menggunakan `crypto.randomInt`. Batas teoritis model adalah 3.839 koin simulasi dari tiga Wild Zeus dan pengali 5, berbeda dari maksimum yang teramati dalam sampel. Versi `prototype-T04d` masih khusus kandidat. [Bukti regresi](evidence/v156-slot-model.txt)
