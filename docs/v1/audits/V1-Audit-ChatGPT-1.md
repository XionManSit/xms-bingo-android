# V1 Direct Upgrade — Audit pengganti ChatGPT 1
21 Desember 2026 WIB | XionManSit/xms-bingo-android
Status: konsolidasi audit fondasi selesai, kandidat SHA diusulkan, bukan persetujuan aktivasi atau kelulusan rilis.

## 1. Fondasi terverifikasi langsung
- V156: branch v156-ultimate-smart-candidate, SHA 51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc.
- Hermes: branch hermes-v156-worker-fix, SHA 78124d020854498b6a82b1564aa40fae8f58fe56. [Perbandingan GitHub](https://github.com/XionManSit/xms-bingo-android/compare/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc...78124d020854498b6a82b1564aa40fae8f58fe56): +3 commit, -0, 17 file berubah, termasuk xms-134.js, xms-extreme155.js, prepare-android.cjs, probe/CI dan bukti. Perbaikan Worker persisten per sesi, korelasi request, teardown dan watchdog. Tidak identik dengan Cloudflare Worker API.
- [Run 50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231) PASS build debug dan probe AVD; source de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4. 61 detik, 17 papan, 12 balasan Catur legal dalam 3 sesi, maks 602 ms, nol timeout/crash/ANR. rAF p95 933,4 ms bukan compositor FPS. Tidak membuktikan HP fisik, signed upgrade, 27 kombinasi, atau soak panjang.
- Temuan baru [diff source run vs HEAD Hermes](https://github.com/XionManSit/xms-bingo-android/compare/de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4...78124d020854498b6a82b1564aa40fae8f58fe56): +1 commit, -0; 8 file dokumentasi/evidence saja (HERMES-HANDOVER, V156 NEXT/PROGRESS/RELEASE-CHECKLIST/RESUME/TEST-REPORT/TRANSITION dan evidence). Tidak ada perubahan source runtime dalam diff tersebut.
- Uji langsung lokal dari file yang dibaca pada SHA Hermes: node tools/v156-ai-worker-protocol.cjs (temp workspace terisolasi), exit 0; sourceReplies=8, embeddedReplies=8, sourceImports=[xms-game132.js,xms-bot135.js], embeddedImports=[]; PASS handshake, request correlation, sequential Catur turns, errors, embedded bundle. Bukan uji Android baru atau uji seluruh game.
- Rekomendasi: gunakan SHA Hermes 78124d020854498b6a82b1564aa40fae8f58fe56 sebagai kandidat fondasi, menghindari kehilangan patch Worker. Tetap menunggu ChatGPT-2 dan persetujuan owner atas SHA serta aktivasi. Tidak perlu selesaikan/rilis V156 untuk memulai V1.
- Branch V1 (v1-ultimate-arena-candidate) tidak ditemukan dalam pencarian terfokus; branch kandidat dan Hermes ditemukan. Ini bukan pemeriksaan semua WIP lokal/remote eksternal. AGENTS.md masih V156; .xms-release.json versionName 1.56.0, versionCode 15601, publish=false. Workflow native mencakup kandidat V156/Hermes, signed V156; tinjau semua trigger/permissions/retention sebelum inisialisasi baru. Jangan menurunkan versionCode APK saat rebrand; pilih kode monotonik di atas seluruh APK terpasang setelah verifikasi. Jaga package ID, signing certificate dan UID.

## 2. Konsolidasi bukti empat laporan audit
Dokumen sumber: V1-Audit-Gemini-1.md, V1-Audit-Gemini-2.md, V1-Audit-Hermes-1.md, V1-Audit-Hermes-2.md. Semua audit baca-saja dilakukan sebagai pengganti oleh ChatGPT, bukan konfirmasi agen eksternal sudah menjalankan pekerjaan.
| Domain | REUSE / FIX / REPLACE / RETIRE | Bukti dan blocker |
|---|---|---|
| Game & AI | REUSE engine dan katalog; FIX orkestrasi 2/4 pemain, 3 level, privacy state, Worker; RETIRE Extreme dari V1 dan game di luar 13 tanpa hapus sejarah | 18/18 smoke terbatas lama, protokol Hermes baru PASS; Gaple 2 pemain, EXP 4 pemain, 27 kombinasi, soak/HP tetap terbuka |
| UI dan grafis | REUSE 2 palet, aset lokal, router konsep; FIX back/keyboard/aksesibilitas/presence; REDESIGN seluruh halaman, metadata PWA; RETIRE shortcut offline | 147 WebP inline, 111 unik pada manifest audit; navigasi/order, 4 quality mode, ukuran APK, audio, fisik belum lulus |
| Identitas, transaksi, admin | REUSE UID, role dan kontrak receipt/ledger, fail closed; REPLACE batas wallet lama dan implementasi otoritatif; FIX self-grant, EXP, audit dan recovery | 20/20 tes mock/pure (7+13), bukan transaksi live. Endpoint wallet null; backend tepercaya, role, idempotensi atomik, migrasi belum terbukti |
| Hybrid & biaya | REUSE Firebase Auth/RTDB domain sempit, implement gateway/Supabase/Appwrite sesuai SPEC | H0–H8 Hermes 2 wajib. Spark 100 koneksi; kuota publik bukan status akun. Rp0, 50–500 concurrent yang feasible, expiry/scheduler, region, provider-policy belum terverifikasi |
| APK & QA | REUSE signing dan jalur build yang diverifikasi historis, FIX trigger dan versionCode, update dan malware scan | AVD debug Hermes PASS terbatas, run signed lama bukan signed Hermes/V1. Fisik, migration dry run, scan APK dan private beta belum lulus |

## 3. Scope lock dan deduplikasi
ZIP XMS-Ultimate-Arena-V1-Direct-Upgrade-Edition.zip: 12 file; struktur ZIP lulus pemeriksaan. MASTER-PROMPT-V1.md dan addendum terbaru mengendalikan scope; FINAL-SCOPE-LOCK.md, MATRIKS-KONSOLIDASI.md dan PROMPT-SEMUA-AGEN.md dipakai sebagai rujukan. 335 usulan historis bukan daftar 335 pekerjaan baru. 13 domain M01–M13, 13 game (8 klasik + 5 slot koin virtual nonredeemable, tanpa pembelian/cashout), 6 game AI/27 kombinasi, dua tema, satu layout, full online, tanpa replay, iklan atau kewajiban Play Store. Target APK <=120 MB dan Rp0 bukan bukti kelulusan.
Satu authoritative store/domain; satu ledger, reconnect service dengan adapter, backup/recovery orchestrator, quota monitor, asset/performance pipeline, audit registry, update validator, QA evidence registry. Tidak boleh menggabungkan permission domain atau membuat dual-write saldo. Slot fair dan terkunci sampai probability/paytable/bonus, overflow, trusted server, ketentuan provider dan legalitas lulus. Transfer kondisional: ikuti aturan 72 jam, refund penuh, reset harian WIB, race/expiry/atomic recovery hanya setelah gate terpenuhi. Tidak ada keputusan angka baru dalam audit ini.

## 4. Peta usulan pemilik satu unit, dependensi dan acceptance
Belum ada agen yang diaktifkan atau ditugaskan implementasi. Setelah owner setuju, Codex 1 integrator tunggal; setiap unit memiliki satu writer pada branch/worktree terisolasi. Kontributor lain audit/patch, tidak menulis file sama. Codex 2 menunggu izin terpisah.
| ID | Domain | Usulan pemilik utama | Dependensi dan acceptance minimum |
|---|---|---|---|
| M01 | Identitas, profil, privasi | Hermes 1 | M07/M11 kontrak UID; revocation, isolasi data publik/privat, migrasi |
| M02 | Multiplayer room & recovery | Gemini 1 | M01/M07/M11, legal state, reconnect tanpa duplikasi, cleanup |
| M03 | Engine AI/aturan | Gemini 1 | M02/M05/M11; 8 klasik, 6 AI/27 kombinasi, Gaple/EXP, hasil sah |
| M04 | Slot & sesi | Codex 1 (usulan setelah izin) | M05/M07/M11 dan review Gemini 2/Hermes 1; scope/gate di atas, recovery dan konsistensi hasil |
| M05 | Ledger, ekonomi, EXP | Hermes 1 | M07/M11, satu trusted ledger, integer, idempotensi, audit dan reconcile |
| M06 | Admin & moderasi | Hermes 1 | M01/M05/M07/M11; reauth, preview, batch, audit, no privileged game outcome |
| M07 | Hybrid API & recovery | Hermes 2 | H0–H8; kontrak API, satu store/domain, rollback dan staging |
| M08 | Kuota/cache/biaya | Hermes 2 | M07; batas free tier nyata, prioritas transaksi, fail closed |
| M09 | UI/nav/aksesibilitas | Gemini 2 | M01/M02/M03/M04/M06/M10 adapters; dua tema, 5 tab, back dan 48dp |
| M10 | Grafis/audio/performa | Gemini 2 | M09, aset lokal original/berizin, 4 kualitas, reduced motion, HP metrics |
| M11 | Keamanan/auth/audit | Hermes 1 | M01/M05/M07; roles, deny-by-default, threat model, regression |
| M12 | APK/update/branding | Codex 2 jika diizinkan, jika tidak Codex 1 secara serial | M09/M10/M11/M13; ID dan signing sama, versionCode naik, signed update, APK <=120 MB target |
| M13 | QA/build/governance | ChatGPT 1 koordinasi; ChatGPT 2 reviewer; Codex 1 writer integrasi | Semua unit; checklist SHA, dependency lock, evidence, scan, approval |

## 5. Urutan eksekusi tanpa duplikasi
P0: persetujuan fondasi + backup/WIP checkpoint; inventaris writer dan jadwal lama; kontrak per domain, policy/free tier, threat model, staging auth/ledger (M01/05/07/08/11/13); keamanan result, recovery, migrasi dry run. Jangan aktifkan billing, jangan menyentuh data produksi.
P1: engine/AI, multiplayer, UI/grafis paralel hanya di unit terpisah (M02/03/09/10); integrasi admin/sosial melalui API, M04 hanya setelah gate; build/update M12 dan regresi signed, kapasitas/performa/failure test.
P2: polishing aksesibilitas/profil/monitoring, evidence lengkap; HP fisik, audit keamanan APK dan malware, rollback, owner-approved private beta terpisah dari rilis. P0/P1/P2 adalah prioritas, bukan alasan melewati gate.
Checkpoint tiap unit: task ID, source SHA, diff, PASS/FAIL/NOT RUN + log, file ownership, blocker, NEXT/RESUME; maksimum 3 percobaan per akar masalah. Jangan menyatakan PASS tanpa evidence terikat SHA.

## 6. Status dan handoff
Audit pengganti 5/6 lingkup selesai: Gemini 1/2, Hermes 1/2, ChatGPT 1; ChatGPT 2 belum. 83,3% adalah hitungan tugas audit, bukan progres implementasi. Tidak semua pengujian lulus, tidak semua WIP eksternal disurvei. Sebelum membuat branch, verifikasi tidak ada writer aktif yang bertabrakan (otomasi V153/V155 dan monitor V156 diketahui; belum diubah), simpan WIP, ulang konfirmasi HEAD dan pilih SHA. ChatGPT 2 memeriksa CI, signed/upgrade, regression, threat/security, fisik dan gate rilis; laporkan NOT RUN yang sesungguhnya. Setelah audit akhir, usulkan satu ZIP konsolidasi (master + bukti), owner setujui SHA dan aktivasi secara eksplisit sebelum satu upload ke Codex 1. Codex 2 tetap tidak aktif sampai izin terpisah.
Tidak ada perubahan GitHub, main, Firebase, data, signing, billing, branch V1, deploy, rilis atau aktivasi Codex. ZIP asli tidak diubah.
