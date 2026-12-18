# Keamanan kandidat V155

## Status revisi · belum siap produksi

| Batas kepercayaan | Perlindungan yang diuji | Yang masih terbuka |
|---|---|---|
| WebView | Penolakan tamu, penghentian layar saat sinyal putus, callback UID, menu AI tanpa Bingo | Kedaluwarsa di tengah pertandingan, pencabutan dan pemulihan room saat pergantian jaringan |
| Firebase Auth | Auth Emulator dan handler HTTP asli di Express loopback, token invalid dan akun disabled ditolak | Validasi App Check, klasifikasi error layanan, pembatasan sebelum verifikasi token, perlindungan lookup email lama |
| Slot | Admin SDK verifikasi token dengan revocation check, admin dari konfigurasi RTDB, cek profil dan blokir, rate limit per UID | Audit akses operator cloud, rotasi identitas admin, penolakan saat konfigurasi berubah bersamaan |
| Firestore | Klien langsung ditolak. Grant, return dan spin menulis jurnal, saldo dan ID dalam satu transaksi. Permintaan tertunda direkonsiliasi atau ditandai batal secara atomik. | Pengujian perangkat ganda, sesi web lintas tab, pengisian storage lokal, laporan anomali dan pemulihan penuh |
| RTDB | Regresi Rules pada data sintetis tanpa perubahan Rules produksi. Poin lama terpisah dari saldo Firestore. | Validasi seluruh hasil yang memengaruhi ranking di backend tepercaya. Aturan lama belum membuktikan semua langkah legal. |

Koin hanya simulasi. Hak admin tidak memberi akses untuk menentukan simbol, peluang atau hadiah. Setiap perubahan kendali slot memiliki catatan terpisah. Kode baru tidak di-deploy. Tinjau Rules dan indeks eksisting, izin service account, lokasi Firestore, batas tagihan dan kebijakan distribusi sebelum meminta izin perubahan produksi. Tidak ada telemetri eksternal baru. Diagnostik JS hanya menulis kategori dan lokasi sumber yang disaring, maksimal 12 catatan lokal dan jeda 15 detik per halaman.

## Arsip sebelum master revisi

**Lingkup** Pemeriksaan kode V155, pengujian lokal pada Firebase Realtime Database Emulator dan data sintetis. Rules kandidat memiliki SHA-256 `f9ed1dcc05fea271c7a1035ea14cfc1fbd42a0977d244e4f1652b336c5d2777b`. Belum diterapkan ke produksi.

## Hasil

| Kontrol | Bukti |
|---|---|
| Penerbitan dan pengembalian | tools/v155-emulator.cjs mencatat 17 operasi diizinkan dan 32 ditolak sesuai ekspektasi. Dua penulisan bersamaan untuk kepala saldo yang sama menghasilkan satu keberhasilan. |
| Saldo awal dan otorisasi | UID baru tanpa entri berarti nol. Penerbitan memerlukan admin dengan email terverifikasi. Pemilik hanya dapat mengurangi saldo sendiri melalui pengembalian. Akun nonaktif dan UID berbeda ditolak. |
| Konsistensi | Satu PATCH memperbarui saldo dan tanda terima tiap UID. Rules mencocokkan identitas, nominal bulat, urutan, waktu, batas saldo dan isi kedua jalur. Uji multi-UID mencakup pembatalan menyeluruh ketika satu entri salah. |
| Riwayat | Entri yang telah dibuat tidak bisa diganti melalui Rules. Pengguna biasa hanya dapat membaca entri miliknya dengan kueri terbatas. Admin melihat 50 entri menurut waktu. |
| Konfigurasi dan chat | Admin mengelola pemberitahuan dan jeda. Pengujian membuktikan aturan penolakan kirim pesan saat chat dijeda. Aksi konfigurasi dari antarmuka menghasilkan catatan log. |
| Kompatibilitas | tools/v153-emulator-test.cjs meloloskan 1.687 pemeriksaan termasuk 715 penolakan yang diharapkan, 521 penulisan langkah, 21 lobi dan 19 siklus papan. tools/v153-migration-test.cjs meloloskan 10 kasus login dengan Auth dan konflik ETag simulasi. |
| Sesi dan navigasi | Uji browser menolak pengiriman ganda, menguji pembatalan transaksi melalui Kembali, serta menyambung ulang chat tanpa mengirim ulang perubahan. QR publik hanya berisi identitas tampilan. |

## Batas dan keputusan

- Poin apresiasi adalah pencatatan terpisah. Pengembalian mengurangi saldo dan mencatat penerimaan oleh sistem admin. Tidak ada dompet admin yang dapat dicairkan. Identitas transaksi dan urutan mencegah pengulangan permintaan yang sama. Dua instruksi yang disetujui ulang dengan ID baru tetap merupakan operasi berbeda.
- Konfigurasi jeda arcade berlaku di akses katalog online. Latihan lokal tetap tersedia. Kode publik menentukan posisi simbol melalui urutan deterministik. Target tetap dan hasil ditentukan langkah pemain. Skor lokal dapat diubah pada perangkat dan tidak digunakan dalam saldo, peringkat atau turnamen.
- Firebase Spark memvalidasi perubahan data melalui Rules. Klien masih menjalankan mekanik permainan. Sistem ini tidak menjamin otoritas penuh server, pencegahan seluruh kecurangan, atau log yang kebal terhadap akses istimewa pemilik proyek.
- Riwayat pengguna dibatasi hingga 40 hasil berdasarkan kueri UID, kemudian diurutkan di perangkat. Riwayat lengkap perlu diperiksa di basis data oleh pengelola berwenang. Daftar aktivitas sensitif menyaring 50 entri log berdasarkan kunci.
- Jalur identifikasi email lama untuk kompatibilitas login masih perlu peninjauan privasi sebelum rilis. Pengujian ini tidak mencakup audit independen, autentikasi akun riil, sesi multipemain internet langsung atau uji beban produksi.
- Tidak ada taruhan, nilai tukar, hadiah koin, Bet atau RTP. Dasar pilihan alternatif arcade ada di [V155-AUDIT.md](V155-AUDIT.md). Klasifikasi dan kelayakan distribusi tetap memerlukan peninjauan pemilik.
- Tanpa pemasangan Rules kandidat, fitur baru yang memerlukan akses ke xms155 mungkin ditolak di produksi. APK pengujian mempertahankan identitas aplikasi utama. Gunakan perangkat terisolasi untuk pengujian. Belum ada persetujuan mengubah produksi, menerbitkan APK atau menggabungkan ke main.

## M02 · Kontrol akses

Endpoint klien dikosongkan. Function menolak lingkungan selain trio emulator loopback demo jika XMS155_APPROVED tidak diaktifkan dan mewajibkan verifikasi App Check di luar emulator. Aktivasi klien memerlukan integrasi penyedia App Check yang sesuai serta layanan tepercaya yang disetujui. Tidak ada deployment atau perubahan skema aktif. Firebase Spark saja belum menyediakan layanan ini. Directory admin memakai orderByKey, halaman 12 ditambah 1 penanda atau lookup Auth email eksak dan indeks UID. Respons dibatasi ke username, UID, saldo dan status. Perubahan saldo memeriksa lagi profil, peran dan batas saldo dalam alur server. Perlu retest multi-perangkat dan review konfigurasi admin serta kebijakan sebelum penggunaan nyata.

## M15 · pencabutan sesi

Panel Sesi dan audit berada di Lainnya. Tombol hanya berfungsi dengan backend tepercaya. Otorisasi admin diverifikasi di server melalui ID token dan email admin terverifikasi. UID admin tidak dapat menjadi target. Audit hanya untuk admin, maksimum 30 peristiwa terakhir. Pembatas laju mencatat satu tanda pemeriksaan per jendela 60 detik dan tidak menonaktifkan akun. Tidak ada data perangkat atau token di audit.

Auth dan Firestore tidak menyediakan transaksi lintas layanan. Reservasi permintaan dan audit pending dibuat secara atomik sebelum pemanggilan Auth. Status confirmed menandakan operasi berhasil di Auth. Status review atau pending memerlukan verifikasi operator. Permintaan dengan ID sama tidak menerbitkan pencabutan ulang. Uji Auth Emulator membuktikan penolakan token terdahulu di handler yang memeriksa revocation. Layanan lama yang tidak memeriksanya bisa menerima token sampai kedaluwarsa. Belum ada bukti pemutusan instan di RTDB atau akun nyata.

## M16 · Pertandingan terverifikasi

Ranking → Pertandingan terverifikasi mendukung Tic Tac Toe, Connect Four dan Gomoku. Skor santai lama dipisahkan. Hanya pemain terdaftar dengan sesi aktif dapat memanggil xms138Ranked. Server menuntut flag ranked dan menolak saat maintenance, memvalidasi giliran, versi dan langkah, lalu memperbarui hasil dan peringkat dalam transaksi Firestore. Dokumen verifiedRooms155, verifiedCreates155, verifiedResults155, verifiedRates155 dan verifiedRanks155 termasuk subkoleksi scores bersifat privat. Peringkat dibatasi 25 nama dan tidak mengirim UID lawan.

Kode room berlaku satu jam untuk bergabung dan langkah diterima hingga 24 jam sesudah pembuatan. Muat ulang secara manual ketika lawan selesai. Perangkat menyimpan kode room terakhir per akun. Tidak ada timer polling. Tiga judul ini tidak membuktikan validasi 18 judul lama lainnya. Aktivasi layanan dan penyedia App Check tetap menunggu izin. Tidak mengubah Rules produksi. Perlu tata kelola masa simpan dan penanganan kolusi sebelum peringkat publik.

## M19 · Auth lewat antarmuka

tools/v155-auth-ui.cjs memakai SDK lokal di Chromium dan hanya meneruskan permintaan ke dua emulator loopback demo-xms-v155. Tiga langkah pendaftaran, penolakan nama admin, login otomatis serta masuk dari dua konteks browser lain dengan username dan email mempertahankan UID. Hak admin tetap ditolak, koneksi terputus menghentikan akses. Tidak ada perubahan data produksi.

Tes awal salah mengharapkan username pada langkah pertama. Koreksi urutan dan transport emulator lokal mengungkap HTTP 400 pada GET /.info/serverTimeOffset.json. Jalur SDK tersebut tidak didukung oleh REST Emulator. Hapus polling lima menit. Manfaatkan header Date saat tersedia pada respons sukses untuk jam tampilan, tanpa mengubah pemeriksaan Rules atau waktu server transaksi. Uji akhir mencatat 8 POST Auth lokal dan 0 respons RTDB gagal. Bukti ini mencakup tiga konteks Chromium terpisah. Pencabutan sesi serentak pada semua jalur lama masih terbuka.

## M21 · Pemeriksaan konsistensi cadangan

Uji awal menemukan bahwa penghapusan referensi terakhir dan perubahan fase dengan pembayaran sama bisa lolos. Server kandidat menyimpan checksum SHA-256 dari entri berurutan dengan kunci objek yang diurutkan. Salinan pembanding disimpan di dalam transaksi Firestore yang sama pada permintaan dan penunjuk hasil terakhir, tanpa pembacaan dokumen tambahan saat resume. Uji ekspor dan impor lokal, pemeriksaan ulang permintaan dan 18 kerusakan sintetis lulus. Lihat evidence/v155-m21.txt.

Checksum mendeteksi ketidaksesuaian salinan. Operator yang mampu mengubah semua salinan tetap membutuhkan pengawasan terpisah. Untuk arsip lama, legacyThrough hanya boleh berasal dari nomor urut yang diverifikasi terpisah. Default nol. Cadangan lama yang tak bisa dibuktikan ditahan untuk diperiksa, tanpa mengubah saldo. App Check nyata, layanan tepercaya dan izin produksi tetap terkunci.

## M28 · panggilan layanan terverifikasi

Klien ledger dan peringkat menunggu bukti App Check pada sesi aktif. Batas pengambilan bukti delapan detik. Perubahan UID atau generasi selama permintaan menggagalkan bukti. Token dan detail kegagalan penyedia tidak disimpan atau dikirim ke log. ID transaksi baru ditulis setelah prasyarat terpenuhi dan tepat sebelum fetch. Timeout sesudah pengiriman tetap memerlukan rekonsiliasi. Endpoint slot APK tetap null. Kunci admin atau bypass emulator tidak disertakan dalam aset aplikasi.

Uji Playwright menggunakan penyedia sintetis yang disuntikkan oleh alat uji dan memeriksa header. Penyedia hilang, token kosong dan kegagalan penyedia menghasilkan nol panggilan ledger dan nol ID tertunda. Verifikasi nyata App Check masih memerlukan konfigurasi yang disetujui. Dua sesi akun dan satu UID lain lulus regresi. Tes integrasi pertama berhenti karena mengirim fungsi renew ke Playwright. Batasi parameter ke data login emulator yang diperlukan, lalu jalankan ulang jalur ledger sampai lulus. Lihat evidence/v155-m28.txt.

## M30 · pemulihan sandi

Uji formulir Chromium menggunakan SDK Auth yang disertakan. Auth Emulator mensimulasikan kotak masuk untuk akun sintetis. Minta pemulihan dari halaman Masuk, periksa pesan instruksi, ganti sandi melalui SDK dan masuk kembali dengan nama yang sama. UID tetap. Sign-out Firebase mengunci permainan. Dua belas permintaan Auth dari browser, tanpa akses RTDB yang ditolak. Bukti hanya mencakup status pengujian. Jangan mengarsipkan log mentah emulator karena simulator layanan email mencetak URL tindakan sementara. Pengiriman nyata dan tautan dari email di Android memerlukan verifikasi tersendiri.

## M31 · pemeriksaan enam permainan

Tiga papan tambahan memakai fungsi transisi deterministik yang sama dengan APK. Catur memeriksa asal, tujuan dan pilihan promosi. Reversi dan Sambung Kotak dapat memberi dua giliran berturut-turut. Server menyimpan aktor tiap langkah untuk memvalidasi replay sesuai giliran aktual. Klien hanya mengirim nomor versi serta tindakan. Layanan tidak menerima nilai skor, status hasil atau salinan posisi dari klien. Peringkat dan hasil final tetap ditulis sekali dalam transaksi terisolasi. Layanan tetap terkunci pada APK tanpa konfigurasi yang disetujui.

Jalankan `node tools/v155-core.cjs` untuk mendeteksi perbedaan implementasi. Saat aturan mesin xms-game132.js berubah, jalankan `node tools/v155-core.cjs --write`, tinjau perbedaan lalu ulangi uji. Mesin server hanya menjalankan transisi dan memeriksa legalitas tiga papan tambahan. Fungsi render dikecualikan dari salinan dan tidak ada pencarian AI pada backend.

Di emulator Catur mencapai skakmat dalam empat langkah, Sambung Kotak selesai pada 24 sisi, dan Reversi setelah 60 langkah. Delapan giliran berulang pada Sambung Kotak dan empat pada Reversi. Ketiga hasil dan peringkat dua pihak diperiksa setelah pemulihan. UI mengirim langkah pertama dari tiap papan dan memeriksa petak serta label di Chromium. Tiga pertandingan server terdahulu juga lulus. Hasil resmi untuk 15 permainan lama lain tetap terbuka, termasuk Bingo. [Bukti](evidence/v155-m31.txt).
