# Cadangan sintetis untuk Google Sheets

Adapter Apps Script terikat pada spreadsheet uji. Fungsi manual menyimpan arsip yang telah disegel oleh alat V156. Pemanggil memberikan Base64 arsip dan ID berupa `sha256:` diikuti hash SHA-256 seluruh berkas. Simpan kunci di luar Google Sheets. Tidak ada web app, trigger, endpoint Firebase atau ID spreadsheet dalam kode.

- `saveSyntheticBackup(base64, expectedId)` menyimpan arsip berlabel sintetis, maksimal 8 MiB terenkripsi, dalam satu penulisan rentang baris. Fungsi mengunci dokumen dan mengembalikan metadata yang sama apabila digest sudah tersimpan.
- `previewSyntheticBackup(id)` membaca ukuran, hash, jumlah sel dan waktu simpan. Fungsi tidak membuat sheet saat arsip belum ada.
- `exportSyntheticBackup(id)` mengembalikan Base64 setelah memeriksa kelengkapan bagian, format dan digest. Kembalikan ke berkas lokal dan gunakan pemeriksa cadangan V156 dengan kunci operator. Tanda tangan autentikasi AES-GCM baru diperiksa oleh alat yang memegang kunci.

Unit test lokal menggunakan tiruan API Sheets, Utilities dan LockService. Akses Google, batas eksekusi Apps Script, retensi, uji konkurensi di Google, jadwal per jam dan biaya aktual belum diverifikasi. Pemasangan di akun Google dan peluncuran trigger belum dilakukan. Tidak memakai data asli atau mengirimkannya ke Google.
