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

Uji otomatis tools/v155-slots.cjs terbatas pada salinan satu dompet sintetis. Pemulihan penuh lintas layanan dan pengukuran waktu pemulihan masih harus dilakukan.
