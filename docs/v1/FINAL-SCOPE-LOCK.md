DIRECT UPGRADE: Bagian awal MASTER-PROMPT-V1.md (21 Des 2026) mengganti syarat selesai/rilis V156; audit fondasi, SHA dan izin aktivasi tetap wajib.

CATATAN REVISI: MASTER-PROMPT-V1.md bagian ADDENDUM WAJIB adalah acuan terbaru jika terdapat konflik.

# FINAL SCOPE LOCK — V1.0.0
Persetujuan pemilik untuk konsolidasi dan finalisasi diberikan dalam percakapan. Ini mengunci lingkup fitur, bukan izin implementasi, deploy, merge, atau rilis. Mulai implementasi hanya setelah audit fondasi V156 selesai dan pemilik menyetujui SHA serta aktivasi; V156 tidak perlu selesai/rilis. Keputusan teknis yang belum terbukti tetap menjadi gate.

## Urutan otoritas
1. Scope lock ini dan ketentuan terbaru master; 2. spesifikasi master; 3. dokumen pendamping. Arsip historis hanya untuk traceability, bukan perintah membuat modul baru.
- 13 game, 24 kombinasi AI, dua tema, satu layout, Full Online; Bingo tanpa AI; tidak ada replay, iklan, pembelian koin, publikasi Play Store, identitas GitHub pada UI. Package dan signing lama dipertahankan. Target 120 MB dan Rp0, bukan jaminan.
- Firebase hanya Auth, room, multiplayer, presence; Supabase ledger/koin/EXP/ranking/rekor; Appwrite chat/DM/notifikasi/laporan; Worker trusted gateway; GitHub internal build/update. Satu sumber otoritatif per domain. Retensi riwayat slot pemain hanya 20 Mega/Super/Jackpot per game; ledger lengkap internal. Unlimited Auto Spin tidak disetujui. Jangan aktifkan fitur kondisional tanpa memenuhi syarat.
- Gunakan 13 kelompok M01–M13 dalam matriks sebagai pemilik pekerjaan, bukan 335 implementasi. Satu engine reconnect untuk room/session dengan adapter; satu quota/cost monitor; satu ledger atomik/idempotent dengan validasi server; satu backup/recovery orchestrator; satu asset/performance pipeline; satu audit framework dengan hak akses terpisah; satu update validator; satu QA evidence registry. Jangan gabungkan otorisasi domain secara tidak aman.
- Urutan: baseline dan backup → kontrak API/ownership/threat model serta verifikasi free tier → staging auth/ledger → UI dan game/AI lokal paralel jika tersedia → integrasi admin/sosial/slot tervalidasi → migrasi dry run → QA regresi/kapasitas/HP fisik → private beta berizin → rilis resmi berizin. Maksimal tiga percobaan per akar masalah, checkpoint tiap unit.
- Gate belum selesai: paytable/probabilitas/bonus/RTP, aturan Gaple 2/3/4 manusia (bukan AI), EXP 4 pemain, integrasi cloud, migrasi, backup/restore, kapasitas 50/100/200/300/500, legalitas simulasi dan ketentuan provider, HP fisik. Jangan mengarang keputusan numerik atau bukti. Bila target bertentangan, minta keputusan pemilik. Tidak ada perubahan main/Firebase produksi/data pemain/signing tanpa persetujuan.


Pembaruan Final Security Edition: Smart APK Security & Malware Scan wajib sebelum distribusi Private Beta, rilis resmi dan setiap update. Ikuti APK-SECURITY-MALWARE-SCAN.md dan bagian terbaru MASTER-PROMPT-V1.md. Catat bukti V1-APK-SECURITY-REPORT.md; jika belum lulus, blokir distribusi. Target Rp0, tanpa bypass proteksi.


Pembaruan final: delapan penguatan keamanan wajib pada APK-SECURITY-MALWARE-SCAN.md dan MASTER-PROMPT-V1.md berlaku untuk seluruh jalur pengembangan, checkpoint dan gate distribusi. Gabungkan dengan modul yang ada; jangan rilis jika belum lulus.


PEMBARUAN WAJIB TRANSFER V1 — Transfer pending kedaluwarsa tepat 72 jam (3 hari) sejak dibuat berdasarkan waktu server. Jika ditolak, refund langsung; jika tidak ada respons hingga tenggat, refund otomatis seluruh nominal dan biaya kepada pengirim, termasuk saat kedua pemain offline. Reset kuota harian pukul 00:00 WIB (Asia/Jakarta) tidak membatalkan pending atau mengubah tenggat. Tolak penerimaan setelah tenggat; gunakan transaksi atomik/idempotent dan pemroses expiry terjadwal yang kompatibel dengan paket gratis, dengan recovery saat gangguan. Notifikasi SISTEM XMS kepada kedua pihak dan countdown berdasarkan waktu server. Uji lintas tengah malam, batas 72 jam, offline, retry dan race accept/refund.


Acuan aktif: MASTER-PROMPT-V1.md, kemampuan terpadu pada setiap domain. Tidak ada registri usulan terpisah.

## Revisi owner 22 Desember 2026
Keputusan owner 22 Desember 2026: Domino Gaple vs AI hanya 4 pemain (1 manusia + 3 AI), Easy/Normal/Hard. Hapus pilihan 1 manusia + 1 AI; tolak konfigurasi 2 pemain di mode AI. Multiplayer sesama manusia tidak diubah; validasi aturan 2 manusia tetap terpisah bila relevan. Total kombinasi QA AI menjadi 24 (Ular Tangga 6, Ludo 6, Gaple 3, Perang Kapal 3, Sambung Kotak 3, Catur 3).

## Revisi room Gaple — 22 Desember 2026
Keputusan owner 22 Desember 2026 — Domino Gaple multiplayer: pilihan 2, 3, atau 4 manusia ditampilkan langsung di room (pengaturan kapasitas oleh host sebelum mulai), bukan menu pilihan terpisah. Tidak ada AI pengisi kursi dalam multiplayer manusia. Vs AI tetap 1 manusia + 3 AI, Easy/Normal/Hard; tidak boleh memilih 2/3 seat AI. Aturan fixture dua/tiga manusia: masing-masing tujuh domino, sisanya stock (mengikuti engine lama; validasi play/draw/pass, ACL kapasitas dan ready/start masih wajib). Empat manusia: masing-masing tujuh domino, stock kosong. Tidak mengubah katalog 13 game atau 24 kombinasi AI. Implementasi room dan uji runtime belum selesai.
