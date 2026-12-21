# P0 · Migrasi sintetis, rollback dan penerimaan QA

Rencana M01/M05/M07/M11 dan kriteria M13. Seluruh pengujian runtime dan perpindahan data di bawah berstatus NOT RUN.

## Inventaris baseline

| Path | Klasifikasi | Penanganan |
|---|---|---|
| landing.html, index.html, functions/session156.js | REUSE / FIX | Pertahankan satu Firebase UID. Satukan otorisasi dan privasi sesuai M11. |
| database.rules.json, firebase.json, firestore.rules, functions/room-policy156.js | REUSE / FIX | Petakan jalur Auth, room, multiplayer dan presence yang dipertahankan. Audit setiap aturan lama sebelum ada mandat perubahan. |
| functions/coin-wallet156.js, functions/coin-grants156.js, functions/experience-ledger156.js, functions/ranked156.js, xms-wallet155.js | REPLACE batas tulis / BLOCKED | Reuse bentuk lama untuk mapping dan uji pembanding. Supabase menjadi penulis ekonomi tunggal setelah cutover tervalidasi. Endpoint dompet klien masih null. |
| xms-social155.js, xms-135.js, xms-139-core.js | FIX / REPLACE penyimpanan | Appwrite menangani pesan, notifikasi dan laporan dengan izin sesuai scope. |
| tools/v156-webview-migration.cjs, tools/v155-migrate.cjs, tools/v156/demo-restore.cjs | REUSE alat bukti | Gunakan fixture dan pembanding setelah ada mandat. Bukti lama terikat lingkungan demo dan SHA asal. |
| package.json, functions/package-lock.json, .github/workflows/ | FIX / BLOCKED | Lockfile Functions tersedia. Root lockfile belum ada. Bekukan Node, npm, SDK, Java, Gradle dan Actions. Verifikasi instalasi terkunci dan hasil build terisolasi sebelum menyatakan reproducible. |

## Dry run dan pemulihan

1. Siapkan snapshot sintetis saja setelah mandat berikut. Cakup UID lama/baru, email/username berubah dan konflik pemetaan, role, profil privat, poin apresiasi, saldo slot, EXP, ranking, rekor, receipt lama, pending, pembatalan dan data yatim. Cadangan terversi, terenkripsi, memiliki checksum, watermark sumber dan latihan restore ke lingkungan kosong.
2. Petakan config/users, indeks email, statistik, xms138/wallet, xms155/balances dan koleksi ledger/ranking yang digunakan. UID sah tetap sama. Nama/email bukan primary key. Pisahkan poin apresiasi dari saldo slot dan jangan menebak konversi. Data ambigu masuk daftar review berdasarkan referensi nonrahasia. Tahan saldo yang tidak dapat direkonsiliasi. Pertahankan arsip sumber.
3. Transformasi deterministik memakai kunci sumber dan ID batch. Impor jurnal sah atau entri pembuka yang disahkan dengan referensi sumber setelah bukti nilai diverifikasi. Pindahkan pendanaan cadangan, deadline dan receipt hanya jika kontrak sumber konsisten. Jangan mengirim ulang notifikasi historis.
4. Rekonsiliasi per UID, per domain dan agregat. Cocokkan identitas, jumlah record, profil, saldo tersedia, saldo cadangan, urutan ledger, EXP, ranking dan rekor. Ulangi batch identik dengan nol entri tambahan. Semua selisih, orphan dan data karantina harus diselesaikan atau diterima terpisah sebelum mengalihkan penulis.
5. Simulasikan cutover dengan pemutusan mutasi lama dan fence epoch pada server. Tunggu transaksi aktif, ambil watermark akhir, impor delta, cocokkan data dan baru alihkan satu penulis. Klien lama gagal aman untuk mutasi domain yang telah dialihkan. Kebijakan room lama dan sumber yang belum kompatibel mesti disetujui sebelum cutover.
6. Sebelum mutasi V1, rollback melalui pengembalian satu penulis lama. Setelah ada mutasi V1, bekukan tulis kedua sisi, rekonstruksi ke lingkungan terisolasi dan replay transaksi sah pasca-watermark memakai ID asli. Rekonsiliasi termasuk cadangan dan expiry sebelum membuka satu penulis dengan epoch baru. Bila reverse mapping belum terbukti, tetap read-only dan selesaikan pemulihan. Jangan menimpa data produksi atau menghapus data lama.

## Matriks penerimaan M13

| ID | Positif | Negatif / gangguan | Bukti lulus kelak |
|---|---|---|---|
| QA-01 M01/M11 | UID lama, profil sendiri, akses publik sah | Auth salah, kedaluwarsa, dicabut, role salah, reauth basi dan akses akun lain | Respons izin/penolakan dan nol perubahan ilegal. |
| QA-02 M05 | Saldo awal nol, grant, return dan ledger sah | Saldo kurang, race, replay, kunci sama dengan payload berbeda, batch parsial | Jumlah kuitansi dan saldo cocok, tanpa duplikasi atau nilai negatif. |
| QA-03 M05/M07 | 100M minimum, plafon 10B dan 10 kirim/hari, biaya 5%, reauth, refund dan reset 00.00 WIB | Race accept/expiry/refund, batas 72 jam, kedua pemain offline, cron putus dan lock 15 menit setelah tiga kegagalan | Satu status terminal, refund tepat satu kali, reserve dan kuitansi utuh. |
| QA-04 M07/M11 | Laporan global, inbox saran privat, izin moderasi, notifikasi resmi | Akses lintas room, pengirim palsu, spam, notifikasi gagal dan retry | Izin, mode privat/publik, retensi dan deduplikasi terbukti. Ledger dan event pending tetap tersimpan. |
| QA-05 H6 | Dry run, impor ulang dan restore snapshot sintetis | UID ambigu, hash salah, orphan, crash dan mutasi penulis lama | Selisih UID/saldo/EXP/rekor nol atau terselesaikan, rollback dan waktu pemulihan tercatat. |
| QA-06 M08/H7 | Beban bertahap per provider dan batas Rp0 | Ambang koneksi RTDB 50/70/80/95, kuota umum 50/70/80/90/100%, Worker throttle, pause dan backlog expiry | Kuota dashboard, latensi, CPU, operasi, egress, biaya dan recovery terukur. |
| QA-07 M13 | 13 game, 27 kombinasi AI, dua tema, navigasi dan perangkat | Reconnect, double action, kehilangan sesi, orientasi | Bukti per judul dan level, Chromium/AVD/HP fisik dibedakan. |
| QA-08 M12/M13 | Build signed, identitas dan upgrade mempertahankan data | Paket/signature/hash salah, downgrade, izin berlebih dan temuan malware | Provenance, SHA APK, cert fingerprint, audit manifest, scan dan hasil HP fisik terikat SHA. |

Setiap bukti memuat SHA, versi skema dan fixture, cakupan, lingkungan, perintah, hasil yang diharapkan/aktual dan status. Gunakan akun sintetis. Redaksi kredensial, data privat dan backup.
