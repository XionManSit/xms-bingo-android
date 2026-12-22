DIRECT UPGRADE: Bagian awal MASTER-PROMPT-V1.md (21 Des 2026) mengganti syarat selesai/rilis V156; audit fondasi, SHA dan izin aktivasi tetap wajib.

CATATAN REVISI: MASTER-PROMPT-V1.md bagian ADDENDUM WAJIB adalah acuan terbaru jika terdapat konflik.

# ADDENDUM WAJIB — XMS Ultimate Development Guardian System
Berlaku bersama SPEC dan CHECKPOINT-PROTOCOL. Sistem pengembangan saja, bukan fitur runtime APK. Jangan menambah biaya, layanan berbayar, atau beban Firebase. Mulai hanya setelah persetujuan baseline V156.

## 20 kontrol wajib
1. Smart Task Priority (Smart Critical Path): Prioritize blocking dependencies and independent safe work; recompute critical path after blockers change.  dahulukan backend Rp0, keamanan, migrasi, mesin game, lalu UI dan rilis; gunakan ID tugas stabil.
2. Smart Dependency Check: petakan prasyarat; jangan mulai tugas yang bergantung pada blocker.
3. Smart Context Recovery: setiap sesi baca AGENTS.md, checkpoint ringkas, bagian SPEC relevan, HEAD dan CI; rekonstruksi dari bukti jika catatan hilang.
4. Smart Duplicate Prevention: cari implementasi dan ID tugas yang sudah ada; gunakan kembali kode yang sesuai.
5. Smart Auto Fix (Smart Error Fingerprint + Smart Stuck Detector): Normalize error signature using component, error code, relevant stack and input version; consult prior verified fixes. Stop after three attempts for same root cause or earlier if unsafe; never reset attempt count by renaming task.  diagnosis log, perbaikan kecil, tes ulang; maksimal tiga percobaan untuk penyebab sama sebelum BLOCKED. Jangan melemahkan tes.
6. Smart Regression Guard (Smart Baseline Protection + Smart Patch Validation): Check diff, lint, relevant tests and baseline contracts before marking PASS; preserve known working behavior.  tes fitur terdampak dan kontrak lama; PASS lama tidak otomatis berlaku pada commit baru.
7. Smart Conflict Detection (Smart Parallel Safety): Assign file ownership and isolated task worktrees; one integrator, review and test overlapping changes before integration.  fetch dan cek status sebelum bekerja/push; jangan force push/reset destruktif; satu penulis aktif per branch.
8. Smart Rollback: revert commit kandidat secara terkontrol setelah audit dependensi; jangan rollback data produksi atau menghapus data pemain.
9. Smart Scope Lock (Smart Scope Drift Guard): Compare diff and task acceptance criteria with approved SPEC; flag unauthorized additions before commit.  jangan menambah tema, game, fitur atau layanan di luar SPEC tanpa persetujuan; catat perubahan usulan.
10. Smart Limit Efficiency: unit kerja kecil, baca file relevan, simpan checkpoint dan push tiap unit; tidak menjanjikan bypass limit.
11. Smart Test Evidence: catat SHA, perintah, hasil, URL CI/artifact, perangkat dan tes yang belum dilakukan; redaksi rahasia/data pribadi.
12. Smart Progress Validator: TODO/IN_PROGRESS/BLOCKED/PASS; PASS hanya dengan bukti relevan; persentase berdasarkan tugas terukur, bukan tebakan.
13. Smart Security Gate: blokir rilis jika rules, otorisasi, transaksi, validasi backend atau tes keamanan gagal/belum terbukti.
14. Smart Cost Gate: verifikasi Spark dan batas layanan gratis termasuk CI/backend; jangan aktifkan billing atau Blaze; jika tidak feasible, BLOCKED dan laporkan opsi tanpa deploy.
15. Smart Data Protection Gate: backup terenkripsi, uji restore di staging, migrasi non-destruktif, verifikasi saldo/EXP/UID; jangan sentuh produksi.
16. Smart Build Recovery: baca log build, perbaiki penyebab, uji ulang; pertahankan package ID, signing key dan versionCode upgrade; jangan memalsukan APK.
17. Smart Release Approval: private beta dan rilis sesuai izin eksplisit; tidak merge main, deploy produksi atau publish resmi otomatis.
18. Smart Final Audit (Smart Requirement Coverage + Smart Final Verification): Trace every active requirement to task ID, acceptance criteria and current evidence; block release on missing evidence.  cocokkan seluruh SPEC, 13 game, 24 kombinasi AI, 2 tema, 4 kualitas, 50 bet, 5 laporan RTP, APK dan pengujian HP fisik; laporkan gap.
19. Smart License Audit: inventaris lisensi kode, font, gambar, audio, SDK; gunakan aset berizin, simpan atribusi; blokir distribusi jika hak belum jelas.
20. Smart Secret Protection: gunakan secrets resmi CI, least privilege, pemindaian kebocoran; jangan catat token/password/signing key; jika bocor, hentikan dan laporkan kebutuhan rotasi.

## Smart Token Efficiency & Context Optimization — bagian Development Guardian

- **Smart Single Source of Truth / Smart Section Index / Smart Instruction Hierarchy:** MASTER-PROMPT-V1.md menjadi sumber spesifikasi aktif saat bootstrap, disalin terverifikasi ke V1-SPEC.md di repo; dokumen pendamping hanya merujuk aturan tersebut. AGENTS.md ringkas, berisi indeks bagian, batas keselamatan dan cara resume. Keputusan pemilik terbaru yang eksplisit menggantikan aturan lama terkait; konflik belum jelas = BLOCKED, jangan menebak.
- **Smart Acceptance Contract / Smart Stop Condition:** tetapkan ID, lingkup, dependensi, tes dan bukti penerimaan sebelum edit; berhenti mengerjakan unit setelah semua kriteria lulus dan checkpoint remote terverifikasi. Gate final tetap wajib.
- **Smart Context Exclusion / Smart Output Budget:** kecualikan biner, arsip, generated output dan log panjang dari pembacaan rutin; buka jika diperlukan untuk audit. Laporan rutin ringkas: ID, SHA, status, bukti, blocker, NEXT; jangan potong bukti keamanan.
- **Smart Minimal Patch / Smart No Rewrite Guard / Smart Dependency Reuse:** edit bagian relevan saja; pertahankan kode valid dan dependensi terkunci yang aman. Refactor atau dependensi baru hanya dengan alasan, audit lisensi/keamanan dan tes dampak.
- **Smart Deterministic Check:** gunakan script lokal untuk lint, hash, pencarian, validasi skema dan pemeriksaan berulang; hasil mesin bukan pengganti review keamanan.
- **Smart Free Tier Budget:** periksa kuota dan batas biaya sebelum operasi; hentikan pekerjaan yang berpotensi berbayar, jangan aktifkan billing. Penghematan token diukur hanya jika metrik tersedia, bukan diasumsikan.

- **Smart CI Concurrency / Smart Build Queue / Smart Artifact Reuse:** deduplikasi run berdasarkan branch, SHA, konfigurasi, toolchain, lockfile dan hash input; antrekan build sesuai kuota gratis. Jangan batalkan signing atau pekerjaan aktif yang berisiko. Reuse artefak hanya jika fingerprint, provenance, hash, signature dan gate terkait masih valid; perubahan input atau bukti tidak cocok mewajibkan build/tes ulang. Semua gate rilis tetap berlaku.

Wajib untuk pengembangan, bukan modul APK. Tidak menambah plugin, MCP, API AI berbayar atau biaya. Tidak mengurangi cakupan SPEC, keamanan atau bukti QA. Pada inisialisasi dan audit final baca seluruh SPEC; pada resume rutin gunakan indeks dan bagian relevan, bukan seluruh dokumen. Jika SPEC berubah, periksa diff dan dampaknya sebelum lanjut.
- Context Loader + Prompt Compression + Smart Repository Map + Smart Context Budget + Smart Compact Checkpoint: Maintain a compact repository map (paths, ownership, entrypoints, test commands) in the existing AGENTS/index; refresh only affected entries. Set a task-specific context budget, expand when evidence or safety requires; never truncate mandatory constraints.  AGENTS.md ringkas berisi aturan keselamatan, indeks heading/ID SPEC, perintah tes dan protokol resume. Simpan SPEC utuh sebagai sumber kebenaran; ringkasan bukan pengganti. RESUME/NEXT cukup memuat SHA, ID tugas, status, file terkait, dependensi, bukti, blocker dan langkah berikut. Jangan salin ulang SPEC ke chat atau checkpoint.
- Task Isolation + File Scanner + Delta Analysis + Smart Task ID + Smart Dependency Map: Use stable unique IDs in the existing task registry; map code, contracts, assets and test dependencies and update affected edges after changes.  satu unit kecil dengan ID stabil; gunakan git status, git diff, git log, rg dan daftar file terarah; baca rentang kode yang diperlukan beserta kontrak/dependensi. Perluas cakupan bila diagnosis atau keamanan menuntut. Hindari scan seluruh repo, aset biner dan direktori build tanpa alasan.
- Context Recovery + Duplicate Prevention + Smart Session Handover + Smart Checkpoint Integrity: Verify checkpoint task ID, branch, base SHA and evidence against actual remote/local state; hand over only the unfinished unit and its dependencies.  fetch HEAD, cek perubahan lokal, CI dan RESUME/NEXT/PROGRESS ringkas; cocokkan bukti PASS dan perubahan eksternal. Baca bagian SPEC dan checkpoint lain sesuai tugas. Pulihkan checkpoint hilang dari bukti, jangan tebak. Jangan ulang implementasi PASS; ulang tes bila dependensi berubah atau gate mewajibkan.
- Test Selection + Log Filter + Build Cache + Smart Build Fingerprint + Smart Test Evidence Cache + Smart CI Resume: Reuse CI run only for matching SHA/input and configuration; check existing run before dispatch. Fingerprint source, assets, lockfile, toolchain, workflow and relevant configuration (never secret values). Reuse test evidence only when dependency inputs, environment, test version and required freshness match; record provenance, invalidate on uncertainty. Mandatory final gates must run.  gunakan pemetaan dependensi untuk tes relevan; ringkas log ke error, konteks, exit code dan lokasi bukti, simpan log lengkap dengan redaksi. Cache build berdasarkan hash input/lockfile/toolchain; invalidasi jika berubah. Wajib tes keamanan dan regresi menyeluruh sebelum rilis; jangan melemahkan tes demi token.
- Reasoning Control + Skill Router: jika tersedia, Low untuk dokumentasi/teks sederhana, Medium untuk UI/grafis, High untuk mesin game, transaksi, migrasi dan audit; Extra High bila tersedia dan diperlukan. Naikkan effort jika masalah kompleks. Muat skill lokal hanya saat relevan; jangan memasang plugin baru tanpa kebutuhan dan persetujuan.
- Script Automation + Smart Reusable Script: Prefer existing deterministic scripts and extend them only when needed; test their behavior and retain reproducible commands.  gunakan script deterministik lokal/CI gratis untuk indeks SPEC, pemeriksaan ID ganda, validasi checkpoint, lint, pemilihan tes, ringkasan log dan verifikasi hash. Gunakan kembali script yang ada; jangan membuat layanan AI tambahan. Uji script dan laporkan exit code.
- Token Monitor + Compact Report: catat token/usage hanya jika tersedia dari alat resmi; jika tidak, tandai tidak tersedia dan gunakan indikator jumlah file dibaca, durasi, tes/build berulang dan ukuran konteks sebagai proxy, bukan angka token. Laporan singkat: ID, perubahan, hasil tes, SHA/CI, blocker, next. Jangan klaim persentase hemat tanpa pengukuran.
- Terapkan Smart Limit Crash Protection dalam protokol checkpoint: checkpoint awal sebelum edit, checkpoint aman sebelum tes panjang, bukti bertahap, commit/push dan verifikasi remote tiap unit. Resume memeriksa perubahan lokal dan run CI yang sama sebelum melanjutkan; jangan ulang PASS tanpa alasan. Maksimal tiga percobaan auto-fix penyebab sama. Limit mendadak tidak dapat dicegah atau dilewati; lanjut setelah kuota tersedia. Pertahankan semua gate Rp0, data, keamanan, main/produksi dan persetujuan rilis.

## File kontrol
Pertahankan AGENTS.md dan seluruh checkpoint lama. Tambahkan V1-TASKS.md (ID, status, kriteria lulus), V1-DEPENDENCIES.md (prasyarat), V1-DECISIONS.md (keputusan dan alasan), V1-COST-REPORT.md (bukti Rp0), V1-SECURITY-REPORT.md (hasil keamanan), V1-REGRESSION.md (tes wajib), V1-EVIDENCE.md (indeks bukti). Jika fungsi tumpang tindih, gabungkan ke file lama dengan indeks jelas di AGENTS.md; jangan duplikasi isi. Semua catatan tanpa rahasia/data pribadi. Commit checkpoint bersama perubahan dan verifikasi remote.

## Gate final
Backend tepercaya Rp0, matematika slot simulasi (koin tidak dapat dibeli/dicairkan), kapasitas Firebase, migrasi, performa HP fisik, privasi/rating usia/lisensi/kepatuhan distribusi wajib dibuktikan. Jika gagal atau belum diuji, jangan klaim siap rilis. Jangan mengubah V156, main atau Firebase produksi. Jangan menganggap dokumen ini sebagai bukti implementasi. Tidak ada pekerjaan otomatis saat Codex limit selain workflow yang memang sudah berjalan/terjadwal.


Pembaruan: ikuti keputusan aktif terbaru dalam SPEC melalui indeks AGENTS.md; periksa perubahan SPEC sebelum melanjutkan. Distribusi signed APK saja, tanpa publikasi Play Store; identitas GitHub tidak muncul pada UI. 335 usulan historis telah dikelompokkan; traceability subfungsi wajib diverifikasi.


Pembaruan Final Security Edition: Smart APK Security & Malware Scan wajib sebelum distribusi Private Beta, rilis resmi dan setiap update. Ikuti APK-SECURITY-MALWARE-SCAN.md dan bagian terbaru MASTER-PROMPT-V1.md. Catat bukti V1-APK-SECURITY-REPORT.md; jika belum lulus, blokir distribusi. Target Rp0, tanpa bypass proteksi.


Pembaruan final: delapan penguatan keamanan wajib pada APK-SECURITY-MALWARE-SCAN.md dan MASTER-PROMPT-V1.md berlaku untuk seluruh jalur pengembangan, checkpoint dan gate distribusi. Gabungkan dengan modul yang ada; jangan rilis jika belum lulus.


Acuan aktif: MASTER-PROMPT-V1.md, kemampuan terpadu pada setiap domain. Tidak ada registri usulan terpisah.
