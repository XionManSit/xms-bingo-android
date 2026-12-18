# XMS Bingo V156 Backup System

Gunakan proyek Apps Script dan Google Sheets yang sudah terhubung. Adapter menyimpan arsip sintetis yang telah dienkripsi AES‑256‑GCM di luar Google. Google Sheets menyimpan ciphertext dan metadata teknis. Kunci tidak masuk Apps Script, Sheets, GitHub, atau log. Tidak ada akses Firebase, URL Fetch, Drive API, maupun web app.

## Pasang dari HP Android

1. Buka Chrome dengan akun operator. Aktifkan **Situs desktop** dari menu Chrome, lalu buka proyek **XMS Bingo V156 Backup System** di `script.google.com`. Putar ponsel ke lanskap bila editor sempit. Biarkan fungsi `testKoneksi` lama tetap ada jika ingin menyimpannya.
2. Tambah file skrip bernama `V156Backup`. Salin **seluruh** isi [Backup.gs](Backup.gs) ke file itu. Jika sudah ada salinan adapter V156 dengan fungsi yang sama, ganti salinan tersebut agar tidak terjadi deklarasi ganda.
3. Isi `V156_SHEET_ID` dengan bagian URL spreadsheet di antara `/d/` dan `/edit`. Isi `V156_OPERATOR_EMAIL` dengan email Google pemilik yang menjalankan trigger. Biarkan `V156_AUTO_RETENTION = false` selama uji awal. Simpan.
4. Pilih `v156TestKoneksi` lalu tekan **Jalankan**. Log semestinya menampilkan `status: OK` dan nama spreadsheet yang benar. Jalankan `v156Setup` untuk membuat tiga tab. Jika diminta otorisasi tambahan untuk Sheets, identitas akun atau ScriptApp, periksa bahwa layar persetujuan adalah proyek Anda.
5. Setel **Akses umum** ke **Dibatasi** pada spreadsheet dan proyek. Batasi editor pada operator tepercaya. Editor bisa mengubah kode atau tabel, jadi jangan memberi hak edit kepada pengguna hanya untuk melihat laporan. Jangan deploy sebagai web app.

## Struktur tabel

| Tab | Kolom | Penggunaan |
|---|---|---|
| V156 Queue | archive · encryptedBase64 · status · attempts · updatedAt · note | Baris 2–251 untuk antrean. Masukkan ID di A, Base64 di B, dan `READY` di C. Biarkan D–F kosong. |
| V156 Encrypted Backups | archive · part · parts · payload · capturedAt · source | Diisi otomatis. Isi sel maksimal 32.000 karakter Base64 per bagian dengan awalan `b64:`. Jangan ubah urutan, menyortir, atau mengedit tab arsip. |
| V156 Restore | archive · bytes · parts · storedAt · digest · encryptedBase64 | Masukkan ID di A2. Smart Restore mengisi B2–F2 sesudah verifikasi. |

## Uji sintetis dan trigger

1. Gunakan ID dan Base64 dari **V156-FIXTURE-SINTETIS.txt** pada lembar antrean. Nilai `READY` harus ditulis persis. Arsip antrean ponsel dibatasi 44.000 karakter Base64 per sel.
2. Jalankan `v156BackupHourly` sekali. Log seharusnya menunjukkan `saved: 1`. Baris berubah menjadi `DONE` dan ciphertext sementara di kolom B dikosongkan. Tab arsip memuat satu backup baru. Jika menguji replay, masukkan kembali fixture yang sama dengan status `READY`. Jumlah arsip tetap satu.
3. Salin ID arsip ke **V156 Restore → A2**, lalu jalankan `v156SmartRestore`. Periksa **SHA-256 cocok** dan status log `PREVIEW_ONLY`. Kolom F berisi ciphertext untuk arsip kecil. Untuk ukuran lebih besar fungsi internal `exportSyntheticBackup(id)` mengembalikan Base64. Pemulihan penuh dengan pemeriksaan tag AES‑GCM tetap dijalankan di alat lokal yang memegang kunci. Pratinjau tidak mengimpor data ke database.
4. Jalankan `v156InstallHourly` sekali. Di panel **Pemicu**, periksa satu trigger berbasis waktu setiap jam atas fungsi `v156BackupHourly`. Pengulangan pemasangan mengembalikan `EXISTS`. Google menentukan menit eksekusi. Jalankan `v156RemoveHourly` untuk menonaktifkannya. Jangan pasang trigger dari akun lain.
5. Trigger memproses paling banyak tiga item per jam. Item gagal diperiksa kembali hingga tiga kali, lalu menjadi `CHECK`. Perbaiki sumber, kosongkan angka percobaan, dan setel kembali status ke `READY`. Gunakan kembali baris `DONE` untuk menjaga antrean aktif dalam 250 baris pertama. Trigger mengarsipkan berkas yang sudah masuk antrean. Belum ada penarikan otomatis dari Firebase.

## Retensi dan biaya

- Jalankan `v156PreviewRetention` untuk memeriksa kandidat penghapusan. Ketika arsip berumur lebih dari 30 hari dan tiga arsip terbaru terverifikasi, satu arsip tertua dapat dibuang per eksekusi. Arsip dihapus hanya dari tab **V156 Encrypted Backups**. Setelah meninjau preview dan menyimpan salinan yang diperlukan, ubah `V156_AUTO_RETENTION` menjadi `true` bila ingin retensi otomatis. Nilai awal `false` tidak menghapus arsip.
- Operasi manual langsung mendukung arsip sintetis maksimal 8 MiB terenkripsi. Queue per sel ditujukan untuk fixture kecil. Gunakan arsip bertahap untuk paket uji lebih besar. Arsip rusak menghentikan penghapusan otomatis jika berada pada arsip yang akan dihapus atau tiga arsip pelindung.
- Jalur ini hanya memakai Google Sheets dan Apps Script bawaan. Target Rp0 bergantung pada kuota dan tipe akun Anda. Pantau **Eksekusi**, pesan batas kuota, dan ukuran spreadsheet. Tidak ada integrasi berbayar atau perubahan Firebase dalam panduan ini.

Pengembangan menguji kode lengkap dengan tiruan API Apps Script dan memverifikasi tag AES‑GCM secara lokal. Pengujian nyata yang dilaporkan pemilik baru mencakup fungsi koneksi lama. Pemicu, eksekusi baru dan retensi di Google masih membutuhkan pemeriksaan sintetis setelah kode ditempel.
