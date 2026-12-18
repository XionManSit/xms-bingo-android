# Pembaruan wajib untuk pemain

Fitur ini tersedia mulai kandidat V155. Konfigurasi ada di RTDB kandidat. Rules dan layanan yang baru hanya diuji di emulator. Tidak ada perubahan produksi.

## Panel admin

1. Pastikan semua pemain dapat memperoleh versi tujuan yang sudah disetujui. Paket uji .test tidak dapat mengganti paket reguler.
2. Buka **Lainnya → Kendali arena → Force Update** sebagai admin terverifikasi. Periksa batas saat ini. Masukkan kode versi Android, misalnya 15501 untuk 1.55.0.
3. Tekan **Terapkan batas versi**. Untuk kode di atas 15501, aplikasi Android resmi harus lebih dahulu menemukan penawaran yang cukup baru melalui pemeriksa native. Pastikan informasi pada dialog benar lalu konfirmasi. Tidak ada kolom URL atau perintah instalasi paksa.
4. Bila rilis ditarik atau tidak tersedia, masuk sebagai admin. Buka kembali panel dan pilih **Nonaktifkan**, lalu konfirmasi. Pemain menekan **Periksa lagi**. Kode 0 menonaktifkan kewajiban. Riwayat tetap ada.
5. Bila dua admin menyimpan bersamaan, buka kembali panel sebelum memutuskan perubahan baru. Nomor urut yang kedaluwarsa ditolak. Jangan mengulang permintaan secara otomatis.

## Cakupan dan batas

- Satu pembacaan kecil per validasi sesi pemain, bersamaan dengan pemeriksaan akun. Pemeriksaan saat masuk, kembali ke aplikasi, terhubung ulang dan penyegaran sekitar 55 detik. Tanpa listener atau timer baru. Admin terverifikasi tetap dapat mengoreksi kebijakan.
- Dokumen tidak ada atau kode 0 berarti nonaktif. Kesalahan baca dan kode tidak valid mengunci sesi sampai verifikasi berhasil. Jika pembacaan ditolak Rules yang belum diperbarui, pemain tidak bisa bermain. Uji kompatibilitas sebelum mengaktifkan layanan. Tidak ada akses tanpa login.
- Saat versi kurang, jalur jeda menutup papan, menghentikan Auto Spin dan mempertahankan ID transaksi yang perlu direkonsiliasi. Pengguna dapat keluar akun. Menutup peringatan tidak memberikan tiket sesi.
- APK reguler menggunakan pemeriksa Android yang memvalidasi sumber tetap, paket, ukuran, SHA-256 dan sertifikat sebelum instalasi dengan persetujuan pengguna. Web memeriksa pembaruan service worker. Uji di Chromium menyimulasikan penawaran dan konfirmasi native. Tidak ada unduhan rilis baru atau instalasi diam-diam.
- RTDB menyimpan xms155/update dan xms155/updateAudit/{id} dalam satu PATCH. Hanya admin terverifikasi dapat menulis. Pemain hanya membaca kebijakan. Identitas admin berada pada riwayat privat. Penyimpanan konfigurasi arena tidak menimpa batas versi.
- Setiap permintaan ke dua handler tepercaya membutuhkan satu pembacaan RTDB tambahan. Jika aktif, server hanya menerima build yang didukung dan memenuhi minimum. Respons 426 mendahului perubahan saldo atau skor. Header kompatibilitas bisa ditiru. Auth, Rules, App Check dan pemeriksaan server tetap wajib. Tambahkan build baru ke daftar server ketika versi baru benar-benar tersedia. Versi lama seperti V154 belum memiliki dialog ini. Layanan RTDB lama yang diakses langsung tidak memvalidasi build aplikasi. Jangan mengklaim pemblokiran semua klien historis.
- Persetujuan pemilik tetap diperlukan sebelum perubahan produksi atau publikasi.
