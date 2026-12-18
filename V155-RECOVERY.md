# Pemulihan kandidat V155

## Batas lingkungan
Catatan ini untuk latihan nonproduksi. Belum ada jadwal backup aktif. Tetapkan akses operator, enkripsi, retensi, sasaran kehilangan data dan waktu pemulihan sebelum rilis. Jangan menyalin akun nyata ke lingkungan pengujian. Gunakan proyek demo terisolasi. Simpan ekspor sensitif di penyimpanan terbatas di luar Git. Jangan mengunggah ekspor mentah atau log token.

## Snapshot konsisten
1. Bekukan alokasi, pengembalian dan spin di layanan. Jeda slot saja tidak cukup. Tunggu operasi aktif selesai. Catat versi layanan, waktu batas dan SHA commit.
2. Simpan Firestore lengkap termasuk slotWallets155 beserta subkoleksi entries, slotRequests155 termasuk pembatalan, slotRates155 dan slotControl155. Jangan hapus ID idempotensi yang belum direkonsiliasi. Simpan RTDB pada batas yang sama, termasuk data pengguna, identitas, konfigurasi, poin lama dan pertandingan. Kelola pemulihan identitas Firebase Auth secara terpisah dengan UID tetap.
3. Arsipkan konfigurasi Firebase, Rules, indeks, pemetaan wilayah dan versi sumber dari Git pada SHA tersebut. Bandingkan konfigurasi terpasang dengan sumber sebelum rollback. Hitung checksum, batasi akses dan verifikasi salinan kedua.
4. Untuk latihan terisolasi jalankan ekspor/impor Firebase Emulator Suite dengan proyek demo di direktori temporer baru. Jangan gunakan perintah deploy, project alias produksi, impor ke proyek aktif atau akses klien untuk restore.

## Validasi dan rollback
Pulihkan ke lingkungan kosong, dengan akses aplikasi ditutup. Periksa checksum, jumlah dokumen, relasi UID Auth ke profil, tiket pembatalan dan saldo awal nol bagi UID yang belum memiliki dompet. Jalankan functions/integrity.js atas semua entri tiap UID yang diurutkan berdasarkan seq. Cocokkan total grant dan return dengan akun admin sah pada waktu transaksi. Bandingkan ledger poin lama secara independen. Jalankan tes pemisahan akun, replay permintaan lama, login ulang dan transaksi baru di lingkungan uji.

Jika ada selisih, hentikan pembukaan layanan. Pertahankan kedua snapshot dan identifikasi entri pertama yang berbeda. Pulihkan snapshot konsisten terakhir di lingkungan baru dan rekonsiliasi transaksi sesudah batas waktu. Jangan menghapus transaksi atau mengubah saldo pengguna langsung. Versi layanan lama hanya dapat diaktifkan jika memahami format jurnal, ID dan pembatalan yang sama. Jika tidak kompatibel, pertahankan layanan slot tertutup. Setiap operasi produksi memerlukan izin terpisah.

## M17 · Pemulihan antarlayanan

Jalankan `bash tools/v155-restore.sh` dari checkout dengan Firebase CLI dan dependensi Functions terpasang. Pastikan port emulator lokal kosong. Skrip membatasi tujuan ke proyek demo-xms-v155 dan loopback. Direktori temporer privat menampung ekspor selama uji. SHA-256 berkas ekspor, Rules, indeks dalam database.rules.json dan sumber dicek sebelum impor. CLI memulai tiga emulator baru dari salinan. Rules dan indeks dimuat dari berkas repo saat startup.

Ekspor sampel termasuk pembuatan data dan shutdown memerlukan 24 detik. Impor sampai shutdown 19 detik. Pemeriksaan data sesudah impor 1.755 ms. Dua UID Auth, relasi profil, empat nilai poin lama, tiga transaksi, hasil spin dan satu permintaan dibatalkan cocok. Replay tiga transaksi mempertahankan saldo. Pengembalian baru menjadi nomor empat dan tidak mengubah poin lama. Lihat evidence/v155-m17.txt. Waktu ini berlaku untuk sampel kecil sintetis.

Sertakan juga slotAudit155, agregat, status pencabutan dan seluruh koleksi verified* beserta subkoleksi dalam rencana cadangan. Sampel ini belum menguji integritas identitas pengguna nyata, pemulihan provider eksternal, kapasitas produksi atau pencabutan yang sedang berlangsung. Jangan melanjutkan permintaan pencabutan pending secara otomatis.

## M38 · konfigurasi dan pertandingan

Perluas cakupan backup dengan xms155/update, xms155/updateAudit, verifiedCreates155, verifiedRooms155, verifiedResults155, verifiedRanks155 beserta subkoleksi scores. Bandingkan ID, aktor, batas minimal dan revisi audit setelah pemulihan. Sebelum mengaktifkan akses pemain, pastikan kode versi minimum yang dipulihkan masih tersedia bagi mereka. Jika perlu, gunakan penonaktifan terverifikasi dari panel. Jangan memotong riwayat.

Uji lokal baru, tiga UID sintetis. Seed dan ekspor 31 detik. Impor, verifikasi dan penutupan 28 detik. Satu pertandingan Tic Tac Toe lengkap, ID penciptaan dan langkah akhir diputar kembali, tetap satu hasil dan satu kemenangan. Profil, inventaris lama, tiga transaksi, pembatalan dan pengembalian berikutnya konsisten. Kebijakan dan audit utuh. [Catatan](evidence/v155-m38.txt).
