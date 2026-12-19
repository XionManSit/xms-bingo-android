# Kontrak data dan otorisasi V156

Firebase sumber data resmi. Simpan cadangan lokal terenkripsi dengan cakupan minimum. Pisahkan kunci, token, dan kredensial dari arsip. Pemulihan mengimpor ke lingkungan terisolasi, memeriksa manifest dan hash, lalu melakukan rekonsiliasi dalam mode baca saja. Data produksi memerlukan persetujuan pemilik.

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

## Penyimpanan dan pemulihan tahap 1

- Koleksi `officialResults156` hanya dapat diisi oleh pemverifikasi server yang akan dihubungkan setelah cakupan game siap. `settleExperience` membaca hasil dari Firestore berdasarkan ID resmi. Firestore Rules menolak akses langsung klien. Tidak ada handler yang menerima hasil pertandingan V156 dari klien.
- Satu transaksi membuat entri per peserta, memperbarui total dan urutan, serta menyimpan bukti pemrosesan di `experienceReceipts156`. Dua proses dengan ID sama mendapat hasil identik. Perubahan hasil setelah pencatatan ditolak. Pertandingan yang ditinggalkan tidak diproses. Saldo akun yang belum dibuat berawal dari nol. Tidak ada tulis ke jalur V155.
- `tools/v156/backup-envelope.cjs` mengenkripsi byte dengan AES-256-GCM, IV acak, dan metadata terautentikasi. Pemulihan menguji tag dan membandingkan SHA-256 sebelum mengembalikan byte. Kunci disediakan pemanggil, tersimpan terpisah dari database dan arsip. Uji saat ini hanya payload sintetis. Adapter ekspor, integritas lintas ledger, retensi dan rotasi kunci masih terbuka.

## Berkas cadangan lokal

Gunakan fixture sintetis. Perintah memakai berkas kunci biner 32 byte berizin 0600. Kunci tidak dicetak atau diteruskan dalam argumen sebagai nilai. Simpan kunci dan arsip di luar repository dan pisahkan penyimpanannya.

```sh
node tools/v156-backup-file.cjs seal /path/test.key /path/fixture.json /path/fixture.xmsbak
node tools/v156-backup-file.cjs preview /path/test.key /path/fixture.xmsbak
node tools/v156-backup-file.cjs restore /path/test.key /path/fixture.xmsbak /path/fixture-restored.json
```

Pratinjau membaca metadata terverifikasi tanpa menulis snapshot. Restore hanya membuat berkas baru berizin 0600 dan berhenti jika nama sudah ada. Format versi 1 memuat penanda, panjang header, metadata, IV, tag dan ciphertext. Pengujian membandingkan byte snapshot, memeriksa proteksi overwrite dan menolak header rusak tanpa membuat berkas. Tidak ada impor ke database. Langkah selanjutnya memerlukan format snapshot lintas koleksi, verifikasi rekonsiliasi, dan adapter backend.

Uji snapshot EXP menggunakan hasil, wallet, entri dan tanda terima hasil transaksi Firestore Emulator. Setelah arsip terenkripsi dibuka, rekonsiliasi memeriksa sidik hasil, peserta, nilai penghargaan, urutan dan saldo. Enam perubahan tidak konsisten ditolak. Firestore Rules menolak 32 operasi baca dan tulis langsung terhadap empat jalur EXP dari empat konteks klien sintetis. Uji pemulihan ke produksi belum dilakukan.

## Kontrak sesi V156

Gerbang internal menerima token Firebase dan jenis operasi yang ditetapkan pemanggil tepercaya. Token diperiksa dengan opsi pencabutan. Sesi hanya sah jika token dan akun Firebase terkini sama-sama menyatakan email terverifikasi. Pemetaan email, username dan UID pada server harus konsisten. Akun dinonaktifkan dan pemblokiran aktif menutup akses. Hak admin berasal dari email operator di konfigurasi server, akun Firebase yang terverifikasi dan UID yang sama. Operasi admin membutuhkan autentikasi ulang dalam lima menit. Gerbang ini tidak menerbitkan token, tidak menulis profil dan belum dihubungkan ke aplikasi atau endpoint V156.

`functions/backup-audit156.js` merekonsiliasi arsip dengan daftar UID eksplisit, saldo warisan yang diaudit menurut aturan V155, dan EXP V156 yang diaudit menurut tanda terima resmi. Saldo tetap di ruang data masing-masing. Uji sintetis mencakup duplikasi, referensi peserta di luar cakupan, dan perubahan saldo. Pemeriksaan ini berlaku untuk cakupan arsip yang dinyatakan. Konsistensi waktu ekspor dan kelengkapan semua akun tetap harus dibuktikan saat adapter dihubungkan.

Bukti gerbang sesi tersedia di [hasil emulator](evidence/v156-session.txt). Profil lama yang belum memiliki pengikat UID dan email tetap tersimpan. Akses sensitif menunggu migrasi profil terverifikasi. Sesi yang sudah dicabut dapat kembali lewat login baru setelah akun lolos validasi.

## Batch koin tahap 2

Preview menerima hanya ID UUID dan daftar username beserta jumlah. Nama asli dinormalisasi dengan trim dan huruf kecil. Nama yang tidak valid tidak diperbaiki secara diam-diam. Server membaca profil, akun Firebase dan saldo V156, lalu menyimpan rencana berusia lima menit dengan UID operator. Maksimal 12 baris untuk membatasi pembacaan. Konfirmasi menerima ID yang sama. Verifikasi sesi dan operator dilakukan lagi. Konfirmasi juga mengecek pemetaan akun dan saldo yang terlihat saat preview. Jika berubah, operator harus membuat preview baru. Dalam Firestore, konfirmasi membukukan satu transaksi atomik untuk seluruh baris, disertai ID entri dan audit. Jumlah adalah koin simulasi gratis. Tidak ada endpoint atau UI aktif.

Preview memeriksa pemetaan akun sebelum transaksi Firestore dimulai. RTDB dan Firebase Auth tidak berbagi transaksi dengan Firestore. Sebelum endpoint aktif, pembatasan akun V156 perlu diperiksa dalam transaksi yang sama dengan penulisan ledger.

Pengembalian V156 menerima ID dan jumlah saja. UID berasal dari sesi pemain. Server menetapkan operator terverifikasi dari konfigurasi. Pengurangan wallet, rekaman pengembalian dan audit menggunakan satu transaksi. Tidak ada kredit yang dapat dibelanjakan pada saldo operator atau pemain lain. Replay identik mengembalikan rekaman asli. Perubahan jumlah atau saldo tidak cukup ditolak. Belum ada endpoint produksi.

## Rekonsiliasi koin V156

Audit lokal menerima satu ekspor konsisten berisi `coins156` beserta entri yang diurutkan menurut urutan, `coinGrantBatches156`, `coinGrantAudit156`, `coinReturnReceipts156` dan `coinReturnAudit156`. Untuk koleksi dokumenter gunakan pasangan ID dan nilai. Audit menghitung ulang saldo setiap wallet dari nol, memeriksa data sumber terhadap setiap entri, dan melaporkan referensi hilang, perubahan saldo atau audit yatim. Rekaman preview boleh belum memiliki entri. Referensi koin warisan tetap berada di luar audit koin V156.

Kontrol darurat koin V156 memakai revisi server dan ID permintaan. Operator terverifikasi dapat menjeda semua transaksi atau mengunci satu UID. Gunakan target null secara eksplisit untuk jeda global. Batch dan pengembalian baru membaca pembatasan dalam transaksi Firestore yang sama dengan saldo dan audit, sehingga perubahan yang bersaing memicu evaluasi ulang. Pengulangan transaksi yang telah dicatat tetap memberi hasil lama. Pembatasan ini hanya untuk perubahan koin V156. Pemutusan seluruh sesi akun belum dihubungkan.

Kontrak katalog `functions/catalog156.js` mendefinisikan 13 judul dan mode yang diizinkan. Mesin EXP memakai kontrak ini. Dua Bingo manusia tidak menerima mode AI, enam papan menerima empat tingkat AI, dan lima slot baru tidak menerima EXP. Pengenal judul lama tetap berada pada sumber dan data lama. Kontrak ini belum terhubung ke katalog UI Android, belum membuktikan penyelesaian 13 permainan dan belum mengaktifkan slot.

Kontrak room V156 mencocokkan ID dan judul permintaan dengan record room yang telah dibaca melalui jalur tepercaya. Kode bernomor lama diperiksa terhadap judul yang tersimpan. Kode berawalan juga harus cocok dengan judul hasil parser lama. Judul yang dikeluarkan dari katalog dan slot tidak dapat menciptakan akses multiplayer melalui kontrak ini. Pertahankan record dan riwayat lama. Kontrak masih perlu dihubungkan ke jalur peluncuran UI, verifikasi akun dan endpoint produksi.

Katalog V156 dipasang pada aset kandidat yang tertanam. Modul browser dihasilkan dari katalog dan kebijakan room server menggunakan tools/v156-build-catalog.cjs. Antarmuka menampilkan delapan judul dengan jalur permainan yang dipertahankan dan lima kartu slot V156 terkunci sampai mesin resmi tersedia. Room papan menolak judul lama yang tidak aktif saat pilih, buat, gabung dan pulihkan. Papan yang diterima masih memakai record dan namespace lama. Penerapan klien belum membuktikan penolakan pada Rules server untuk penggunaan klien lama. Riwayat dan definisi lama tidak dimigrasikan atau dihapus.

UI AI menampilkan Mudah, Normal, Sulit, dan Extreme untuk enam papan yang aktif. Catur dan Sambung Kotak memakai langkah legal acak pada Mudah, batas kedalaman 1 pada Normal, 3 pada Sulit, dan anggaran adaptif pada Extreme. Pada Ludo, Gaple, dan Perang Kapal, bot memilih langkah berdasarkan pengamatan yang memang tersedia. Ular Tangga mempertahankan aturan dadu di semua tingkat. Jumlah kombinasi yang berhasil dibuka adalah 24. Empat tingkat Catur masing-masing menjalankan satu balasan bot di Chromium. Kelulusan ini belum mencakup seluruh pertandingan, HP fisik, atau ranking resmi.

## Multiplayer terverifikasi V156

Layanan internal V156 menerima aktor hasil verifikasi sesi server untuk Catur dan Sambung Kotak. Server menentukan UID peserta, urutan dan legalitas langkah. Versi langkah dan identitas pengirim memungkinkan pengulangan permintaan yang sudah diproses. Hasil akhir, EXP kedua peserta dan tanda terima ditulis atomik. Menyerah belum termasuk penyelesaian EXP. Layanan menyimpan room di namespace V156 terpisah dan belum dipanggil oleh endpoint maupun UI Android.

Dua sesi Firebase Emulator menyelesaikan kedua permainan, termasuk sambung ulang dengan sesi baru pada Catur. Bukti dan regresi EXP tersedia di [hasil emulator](evidence/v156-ranked.txt).

Bingo 75 dan Bingo Multiplayer menunggu sesi online sebelum membuka iframe. Uji Chromium atas aset Android memutus koneksi pada kedua halaman, memeriksa kembalinya lobby dan memastikan iframe tidak diluncurkan kembali otomatis setelah koneksi pulih. Kontrak menolak AI untuk keduanya. Uji ini memakai sesi sintetis dan mencakup gerbang halaman. Penyelesaian room aktif pada dua perangkat masih perlu diuji. [Bukti gerbang Bingo](evidence/v156-bingo-gate.txt)

## Penyelesaian slot privat kandidat

Layanan internal menerima ID permintaan UUID, tema, dan versi model. UID berasal dari sesi pemain. RNG, biaya, hasil, hadiah serta sisa Free Spin berasal dari server. Firestore menyimpan saldo, entri ledger, status tema, dan tanda terima dalam satu transaksi. Sembilan simbol hasil disimpan sebagai daftar datar untuk kompatibilitas Firestore. Pemakaian ulang ID pada tema yang sama mengembalikan hasil semula. Tema yang berbeda dengan ID sama ditolak. Pencarian tanda terima dibatasi ke UID sesi. Pembatasan koin diperiksa di dalam transaksi. Saldo mendekati batas menolak putaran sebelum pengundian untuk menjaga distribusi hasil.

Ekspor konsisten yang memuat spin harus menyertakan `slotReceipts156` sebagai `slotReceipts`. Audit mencocokkan tanda terima, urutan ledger, biaya, hadiah, saldo, serta rantai status Free Spin dan carry antarhasil. Firestore Emulator menguji transaksi dengan stub Auth dan profil sintetis, termasuk fixture Free Spin tertunda. Layanan masih belum terhubung ke endpoint kandidat atau aplikasi. [Bukti transaksi](evidence/v156-slot-settle.txt)

### Pertandingan Bingo dengan Firebase Emulator

Dua konteks Chromium terpisah per judul memainkan room dengan token Auth Emulator dan permintaan REST ke RTDB Emulator memakai Rules repo. Bingo 75 menyelesaikan pembuatan room, persetujuan peserta, lima undian pada kartu uji, sambung ulang ke room yang sama dan penetapan pemenang. Bingo Multiplayer menyelesaikan Ready, pengambilan angka bergiliran, sambung ulang dan penyimpanan bukti lima garis. Pengujian memakai polling bawaan dengan SSE diblokir, dan seluruh akun serta room bersifat sintetis. Uji dua HP dan pengiriman SSE masih terbuka. [Bukti pertandingan](evidence/v156-bingo-rooms.txt)

Varian `--sse` menjalankan ulang kedua pertandingan menggunakan EventSource native Chromium yang meneruskan stream RTDB Emulator melalui relay loopback. Kedua room menerima event sebelum dan setelah koneksi ulang, lalu menuntaskan hasil yang sama seperti jalur polling. [Bukti SSE](evidence/v156-bingo-sse.txt)

Uji tambahan memproses satu putaran berbiaya untuk setiap tema Zeus, Aztec, Kipas, Naga, dan Phoenix. Audit menggabungkan 11 entri ledger dari grant, return, dan spin. Firestore Emulator menolak 32 akses langsung terhadap wallet, status tema, entri, dan tanda terima untuk tamu, pemilik saldo, akun lain, serta akun dengan klaim admin. Jalur yang diuji tetap internal. [Bukti lima tema dan Rules](evidence/v156-slot-five.txt)

### Smart Restore lokal

`node tools/v156-backup-file.cjs preview-archive <key> <archive>` memeriksa arsip terenkripsi sintetis dan mengembalikan ringkasan audit. `restore-archive <key> <archive> <output>` menjalankan pemeriksaan yang sama sebelum membuat file keluaran baru dengan izin 0600. File yang sudah ada dilindungi dari overwrite. Kedua operasi bekerja pada file lokal.

Audit mendukung koin V155, EXP V156, serta ekspor koin V156 yang mencakup grant, return dan tanda terima spin. Audit menolak wallet dan rencana grant yang keluar dari cakupan akun arsip. Uji Firestore Emulator memulihkan 11 entri dari arsip terenkripsi, dan uji file menolak penulisan jika saldo tidak konsisten. Pemulihan ke koleksi resmi, penerapan retensi otomatis dan jadwal backup belum teruji. [Bukti Smart Restore](evidence/v156-smart-restore.txt)

Perintah `node tools/v156-backup-file.cjs plan-retention <key> <directory> <days> <minimum-copies>` menilai file arsip sintetis `.xms` atau `.xmsbackup` dari umur timestamp terautentikasi. Hanya arsip yang lolos audit dihitung dalam jumlah cadangan minimum. Arsip dengan timestamp mendatang atau data bermasalah dilaporkan sebagai belum terverifikasi. Perintah menghasilkan daftar lokal untuk peninjauan tanpa menghapus file. [Bukti retensi](evidence/v156-retention.txt)

### Enam pertandingan papan di emulator

Dua konteks Chromium menggunakan token Firebase Auth Emulator dan RTDB Rules repo. Ular Tangga, Ludo, Domino Gaple, Perang Kapal, Sambung Kotak, dan Catur masing-masing membuka room, mengikutsertakan lawan, menyimpan langkah, dan mencapai hasil akhir. Catur juga memulihkan room di tengah pertandingan. Jalur santai ini terpisah dari hasil ranking resmi. HP fisik dan penggunaan lintas jaringan masih terbuka. [Bukti enam papan](evidence/v156-board-rooms.txt)

## Jalur HTTP demo untuk slot

`tools/v156/demo-slot-http.cjs` membuka listener loopback pada proyek demo yang ditetapkan dan menuntut Auth, RTDB, serta Firestore Emulator. `POST /slot/spin` memakai token Firebase pemilik sesi dan menerima ID permintaan, tema, serta versi model. `POST /slot/reconcile` mencari tanda terima berdasarkan ID milik sesi itu. Payload kecil dan respons tanpa cache merupakan bagian dari kontrak demo. Kesalahan internal tidak ditampilkan ke pemanggil.

Uji mencakup pemberian saldo oleh admin, penolakan saldo nol, dua klien yang mengulang ID secara bersamaan, pemulihan tanda terima, isolasi UID, pengembalian ke operator yang dikonfigurasi, dan penolakan akun diblokir. Adapter berada pada alat QA dan belum terhubung ke APK atau gateway tepercaya dengan biaya Rp0. [Bukti HTTP demo](evidence/v156-demo-slot-http.txt)

## Staging restore di Firestore Emulator

`node tools/v156/demo-restore.cjs <key-file> <synthetic-archive>` memverifikasi enkripsi, cakupan, dan isi ledger sebelum membuat salinan bertahap di `qaRestores156`. Satu transaksi menyimpan manifest dan potongan. ID berdasarkan SHA-256 arsip membuat dua permintaan identik memakai satu hasil. Pembacaan kembali menyusun potongan dan mengulang pemeriksaan hash serta rekonsiliasi. Batas 4 MiB menjaga ukuran transaksi Firestore. Perintah hanya terbuka pada proyek demo yang ditetapkan dan host emulator loopback.

Uji menyimpan dua potongan dari arsip dengan koin V155, EXP, dan koin V156. Saldo sintetis yang sudah ada tetap sama. Arsip dengan saldo cacat tidak menulis apa pun, sedangkan potongan staging yang berubah tidak lolos verifikasi. Penyatuan data hasil restore ke koleksi resmi tetap menjadi gerbang tersendiri. [Bukti staging restore](evidence/v156-demo-restore.txt)

Adapter demo berbagi pekerjaan spin yang masih diproses hanya jika token sesi dan body sama. Setiap permintaan tambahan tetap melalui verifikasi sesi. Setelah operasi selesai, permintaan memakai jalur biasa untuk mengambil tanda terima resmi. Uji protokol menyatakan akun yang diblokir ditolak saat meminta pemulihan maupun mengulang ID lama. [Bukti kinerja dan regresi](evidence/v156-demo-slot-coalesced.txt)

Ekspor saldo V156 dapat menyertakan `slotStates` per wallet sebagai daftar dokumen `{id, value}`. ID adalah tema slot. Nilai `freeRemaining` dan `carry` harus sama dengan status yang dihitung ulang dari urutan tanda terima putaran. Pemeriksaan menolak tema yang hilang, duplikat atau mempunyai status berbeda. Cadangan lama tanpa dokumen status tetap dapat diaudit dari tanda terima. Uji hanya menggunakan Firestore Emulator dan tidak menjalankan pemulihan produksi. [Bukti audit status](evidence/v156-slot-state-archive.txt)
