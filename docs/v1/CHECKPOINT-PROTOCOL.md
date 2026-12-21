DIRECT UPGRADE: Bagian awal MASTER-PROMPT-V1.md (21 Des 2026) mengganti syarat selesai/rilis V156; audit fondasi, SHA dan izin aktivasi tetap wajib.

CATATAN REVISI: MASTER-PROMPT-V1.md bagian ADDENDUM WAJIB adalah acuan terbaru jika terdapat konflik.

# ADDENDUM WAJIB — Smart Checkpoint & Auto Resume
Berlaku setelah baseline V156 disetujui. Instruksi ini melengkapi seluruh SPEC, bukan menggantinya. Jangan mengandalkan ingatan percakapan Codex. Sumber kebenaran adalah file proyek dan commit GitHub pada branch v1-ultimate-arena-candidate.

## Inisialisasi dan checkpoint
- Audit HEAD, git status, riwayat commit, branch remote, CI dan file proyek. Jangan reset, force push, menimpa pekerjaan lain atau membuat ulang proyek. Jika ada konflik, hentikan perubahan terkait dan laporkan.
- Simpan MASTER-PROMPT-V1.md utuh sebagai V1-SPEC.md pada branch kandidat; jangan mengurangi persyaratan. Buat atau perbarui AGENTS.md sesuai struktur repo (pertahankan instruksi lama) agar setiap sesi mengikuti indeks SPEC dan checkpoint ringkas; baca bagian relevan sesuai kebijakan efisiensi konteks.
- Pertahankan V1-PROGRESS.md (ID tugas, status TODO/IN_PROGRESS/BLOCKED/PASS, bukti), V1-RESUME.md (HEAD baseline, commit pekerjaan terakhir, file diubah, langkah terakhir, langkah lanjut, perintah tes), V1-NEXT.md (prioritas dan dependensi), V1-TEST-REPORT.md (perintah, hasil, log/run URL, tes belum dijalankan), V1-BLOCKERS.md (kendala, percobaan, solusi), V1-CHANGELOG.md, V1-RELEASE-CHECKLIST.md. Jangan simpan rahasia atau data pemain di file ini.
- Pecah pekerjaan menjadi unit kecil. Sebelum unit, catat IN_PROGRESS dan kriteria lulus. Setelah unit, jalankan tes relevan, catat hasil nyata, perbarui checkpoint, commit dan push ke branch kandidat. Verifikasi SHA remote dan status CI; jika push gagal, simpan lokal, laporkan dan jangan mengklaim sukses. Jangan menunggu limit. Jangan tandai PASS tanpa bukti. Catat perubahan belum selesai secara aman tanpa memasukkan rahasia; jangan merusak build kandidat.
- Smart Limit Crash Protection (penguatan checkpoint yang sama): sebelum mengedit setiap unit kecil, simpan ID, baseline SHA, status IN_PROGRESS, kriteria lulus, file terkait dan langkah berikut dalam checkpoint ringkas; commit/push checkpoint awal dan verifikasi remote. Jangan menunggu peringatan limit.
- Sebelum tes/build panjang, simpan perubahan yang aman dan checkpoint dengan status IN_PROGRESS, perintah, SHA kode yang diuji serta ID/URL run jika tersedia. Jika perubahan belum layak masuk kandidat, gunakan checkpoint lokal atau branch WIP privat terpisah yang diizinkan, tanpa deploy/rilis; jangan memasukkan rahasia, data pemain atau artefak besar. Jangan klaim aman lintas sesi sebelum push terverifikasi.
- Setelah tiap unit dan tiap hasil tes penting, simpan bukti secara bertahap, commit/push perubahan valid beserta checkpoint dan verifikasi SHA remote. PASS hanya jika bukti sesuai kode yang diuji. Jika push gagal, pertahankan perubahan lokal, catat status belum tersinkron dan hentikan pekerjaan baru sampai terselesaikan.
- Resume setelah limit mendadak: cek git status, diff staged/unstaged, file untracked, HEAD lokal/remote dan CI; lindungi perubahan lokal sebelum rekonsiliasi. Jangan reset/clean/force push atau menimpa pekerjaan lain. Cocokkan ID tugas dan SHA dengan checkpoint, pulihkan dari commit/bukti/WIP yang tersedia, lanjutkan langkah belum selesai. Jika CI masih berjalan, periksa run yang sama; jangan membuat build duplikat. Ulang hanya tes yang terputus, tidak terbukti atau terdampak perubahan. Bila perubahan belum tersimpan dan lingkungan lama hilang, rekonstruksi hanya unit terakhir yang hilang, bukan seluruh proyek.
- Tidak bergantung pada riwayat chat, sinyal limit atau kemampuan menjalankan tindakan setelah kuota habis. GitHub Actions hanya menjalankan workflow yang sudah dikonfigurasi, bukan pengganti Codex. Tidak ada jaminan pemulihan perubahan yang belum tersimpan. Uji simulasi interupsi sebelum edit, saat edit, sebelum/saat tes, setelah commit sebelum push, push gagal dan setelah push; verifikasi tidak ada kehilangan progres yang sudah tersinkron, duplikasi tugas atau PASS palsu. Catat bukti dalam laporan QA yang ada.

### Smart Recovery Journal + Smart Remote Checkpoint

- **Smart Last Known Good / Smart Task State Machine:** catat SHA stabil terakhir beserta bukti; status PENDING → RUNNING → TESTING → PASS, atau FAIL/BLOCKED/NOT RUN. PASS hanya dengan bukti cocok dan checkpoint tersinkron; interupsi bukan PASS.
- **Smart Interrupted Task Recovery / Smart Resume Validation / Smart Checkpoint Conflict Guard:** fetch dan cocokkan branch, HEAD remote, diff lokal, ID tugas, revisi SPEC, fingerprint dan run CI. Rekonsiliasi checkpoint usang tanpa menimpa progres baru; satu penulis per area. Lindungi WIP lokal, lanjutkan langkah belum selesai; jika WIP hilang, pulihkan hanya unit terakhir. Jangan reset/clean/force push. Uji interupsi dan konflik checkpoint dengan data sintetis; catat hasil pada laporan yang ada.

Gunakan PROGRESS/RESUME/NEXT yang sudah ada sebagai jurnal ringkas: ID tugas, SHA dasar, file terdampak, status edit/tes, run ID dan langkah berikut. Simpan sebelum operasi panjang dan setelah unit valid; verifikasi SHA remote serta keberadaan checkpoint pada commit remote. Jika push gagal, tandai belum tersinkron, lindungi perubahan lokal dan jangan mulai tugas baru. Resume cocokkan jurnal dengan diff dan bukti CI; jangan mengulang run yang masih aktif atau sudah valid. Uji interupsi dan pemulihan; perubahan belum tersimpan tetap dapat hilang.

## Protokol resume setiap sesi
1. Pastikan repo dan branch benar; fetch remote, cek status lokal, HEAD dan CI terbaru. Jangan checkout paksa atau menghapus perubahan lokal. Rekonsiliasi checkpoint dengan commit aktual; jika ada perubahan eksternal, tinjau dahulu.
2. Baca AGENTS.md, RESUME, NEXT dan status tugas pada PROGRESS; baca bagian V1-SPEC.md dan checkpoint lain yang relevan. Periksa diff SPEC jika berubah. Jika file hilang, rekonstruksi dari riwayat commit, diff dan bukti tes; jangan menebak status.
3. Lanjutkan tugas IN_PROGRESS atau BLOCKED yang bisa diselesaikan, kemudian TODO prioritas tertinggi. Jangan mengulang tugas PASS kecuali perubahan dependensi atau regresi mengharuskan tes ulang.
4. Jalankan tes relevan, perbaiki kegagalan, perbarui checkpoint, commit/push dan verifikasi. Ulangi sesuai kuota dan izin. Jika terblokir, catat penyebab dan langkah berikutnya; jangan membuat loop tak terbatas.
5. Selalu pertahankan Rp0, main/Firebase produksi/data pemain/signing key, dan larangan deploy/rilis tanpa persetujuan. Tidak ada klaim pekerjaan otomatis saat Codex limit.

## Efisiensi resume
Ikuti Smart Token Efficiency & Context Optimization di Development Guardian. Simpan indeks heading/ID SPEC dalam AGENTS.md; checkpoint ringkas tanpa salinan SPEC. Baca penuh hanya saat inisialisasi/audit final; perluas konteks bila risiko atau perubahan menuntut.

## Guardian
Ikuti DEVELOPMENT-GUARDIAN.md (juga tertanam utuh di SPEC). Indeks file kontrol di AGENTS.md; jalankan gate keamanan, biaya, data dan rilis.


Pembaruan: ikuti keputusan aktif terbaru dalam SPEC melalui indeks AGENTS.md; periksa perubahan SPEC sebelum melanjutkan. Distribusi signed APK saja, tanpa publikasi Play Store; identitas GitHub tidak muncul pada UI. 335 usulan historis telah dikelompokkan; traceability subfungsi wajib diverifikasi.


Pembaruan Final Security Edition: Smart APK Security & Malware Scan wajib sebelum distribusi Private Beta, rilis resmi dan setiap update. Ikuti APK-SECURITY-MALWARE-SCAN.md dan bagian terbaru MASTER-PROMPT-V1.md. Catat bukti V1-APK-SECURITY-REPORT.md; jika belum lulus, blokir distribusi. Target Rp0, tanpa bypass proteksi.


Pembaruan final: delapan penguatan keamanan wajib pada APK-SECURITY-MALWARE-SCAN.md dan MASTER-PROMPT-V1.md berlaku untuk seluruh jalur pengembangan, checkpoint dan gate distribusi. Gabungkan dengan modul yang ada; jangan rilis jika belum lulus.


Acuan aktif: MASTER-PROMPT-V1.md, kemampuan terpadu pada setiap domain. Tidak ada registri usulan terpisah.
