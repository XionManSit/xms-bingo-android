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
