DIRECT UPGRADE: Bagian awal MASTER-PROMPT-V1.md (21 Des 2026) mengganti syarat selesai/rilis V156; audit fondasi, SHA dan izin aktivasi tetap wajib.

CATATAN REVISI: MASTER-PROMPT-V1.md bagian ADDENDUM WAJIB adalah acuan terbaru jika terdapat konflik.

# Addendum wajib: V1 Super Fast Track Parallel Development Mode
Aktifkan hanya setelah audit fondasi V156 selesai dan SHA serta aktivasi disetujui pemilik. Pertahankan seluruh spesifikasi V1, Guardian dan checkpoint; aturan keamanan, biaya Rp0 dan persetujuan rilis selalu lebih tinggi daripada target waktu.

## Jalur kerja
A: rebranding, UI, navigasi. B: 13 game dan enam AI. C: aset lokal 3D/2.5D, animasi, audio. D: lima slot virtual, paytable, matematika RTP dan validator. E: admin, profil, koin, EXP. F: Firebase, keamanan, Smart Update. Dahulukan pembuktian backend tepercaya Rp0 sebagai dependensi kritis. Petakan dependensi dan kepemilikan file dalam V1-TASKS.md dan V1-DEPENDENCIES.md. Gunakan satu integrator pada branch v1-ultimate-arena-candidate; bila tersedia pekerja paralel, gunakan branch/worktree tugas terisolasi dan satu penulis per area, integrasi serial setelah review dan tes. Jangan mengubah main, Firebase produksi, signing atau data pemain. Bila hanya satu agen tersedia, jalankan batch independen secara bergantian; jangan mengklaim paralel yang tidak terjadi.

## Percepatan dan bukti

- **Smart CI Concurrency / Smart Build Queue / Smart Artifact Reuse:** deduplikasi run berdasarkan branch, SHA, konfigurasi, toolchain, lockfile dan hash input; antrekan build sesuai kuota gratis. Jangan batalkan signing atau pekerjaan aktif yang berisiko. Reuse artefak hanya jika fingerprint, provenance, hash, signature dan gate terkait masih valid; perubahan input atau bukti tidak cocok mewajibkan build/tes ulang. Semua gate rilis tetap berlaku.

- Smart Batch Editing + Smart Asset Reuse: kelompokkan perubahan terkait dalam unit kecil yang dapat diuji dan dipulihkan; gunakan kembali aset berizin yang sudah lolos kualitas, ukuran dan kompatibilitas. Jangan gabungkan tugas berisiko atau mengorbankan checkpoint.
- Ikuti critical path, ownership file, fingerprint build, CI resume dan gate bukti Guardian; tidak ada pengulangan build/tes valid tanpa alasan. 
- Terapkan kebijakan efisiensi konteks Guardian: satu ID per unit, diff terarah, cache tervalidasi, tes selektif dan laporan ringkas; regresi penuh tetap wajib sebelum rilis.
- Reuse engine V156 yang terverifikasi; jangan menulis ulang tanpa alasan dan bukti.
- Batch tugas sejenis, proses aset berkelompok, gunakan cache build berdasarkan hash input dan incremental build.
- Uji selektif perubahan beserta dependensinya; jalankan regresi lintas jalur saat integrasi dan seluruh QA sebelum rilis. Jangan melemahkan tes atau melewati gerbang.
- Auto-fix maksimal tiga percobaan per penyebab sesuai Guardian, lalu catat BLOCKED. Lanjutkan tugas independen yang aman.
- Simpan checkpoint, commit kecil, bukti SHA/CI/tes dan NEXT setelah setiap unit; ringkas konteks tanpa menghapus spesifikasi. Saat limit, lanjutkan dari HEAD terakhir yang tersimpan setelah kuota tersedia. Tidak ada janji agen berjalan saat limit.
- Batasi concurrency CI sesuai kuota gratis; batalkan run usang hanya jika aman, jangan membatalkan signing atau transaksi aktif. Jangan aktifkan billing atau layanan berbayar.

## Jadwal indikatif, bukan tenggat wajib
Hari 1–2 fondasi; 2–7 UI; 2–8 game/AI; 2–10 aset dan slot; 3–11 admin/profil; 1–14 Firebase/keamanan; 14–18 integrasi/audit; 19–21 beta/uji HP fisik. Target agresif 14–21 hari hanya jika kapasitas paralel, baseline, kuota dan dependensi memungkinkan; target fast track 21–30 hari, dapat lebih lama. Jangan menyatakan selesai berdasarkan kalender. Semua gerbang keamanan, RTP, Rp0, migrasi, performa, HP fisik dan distribusi harus memiliki bukti. Rilis hanya setelah persetujuan eksplisit pemilik.


Pembaruan: ikuti keputusan aktif terbaru dalam SPEC melalui indeks AGENTS.md; periksa perubahan SPEC sebelum melanjutkan. Distribusi signed APK saja, tanpa publikasi Play Store; identitas GitHub tidak muncul pada UI. 335 usulan historis telah dikelompokkan; traceability subfungsi wajib diverifikasi.


Pembaruan Final Security Edition: Smart APK Security & Malware Scan wajib sebelum distribusi Private Beta, rilis resmi dan setiap update. Ikuti APK-SECURITY-MALWARE-SCAN.md dan bagian terbaru MASTER-PROMPT-V1.md. Catat bukti V1-APK-SECURITY-REPORT.md; jika belum lulus, blokir distribusi. Target Rp0, tanpa bypass proteksi.


Pembaruan final: delapan penguatan keamanan wajib pada APK-SECURITY-MALWARE-SCAN.md dan MASTER-PROMPT-V1.md berlaku untuk seluruh jalur pengembangan, checkpoint dan gate distribusi. Gabungkan dengan modul yang ada; jangan rilis jika belum lulus.


Acuan aktif: MASTER-PROMPT-V1.md, kemampuan terpadu pada setiap domain. Tidak ada registri usulan terpisah.
