# Panduan agen — upload satu kali
Repo XionManSit/xms-bingo-android. Fondasi baca-only v156-ultimate-smart-candidate; setelah owner setujui SHA dan CODEX-1 inisialisasi, kandidat v1-ultimate-arena-candidate. Jangan gunakan prompt implementasi sebelum gerbang aktivasi. Tidak perlu login atau mengirim secret melalui chat.
## Tahap A: audit non-Codex (sekarang)
Semua agen: hentikan penambahan fitur V156, simpan WIP pada branch masing-masing, jangan timpa branch lain. Baca bukti baseline, catat SHA, PASS/FAIL/NOT RUN, blocker, rekomendasi REUSE/FIX-IN-V1/REPLACE/RETIRE/BLOCKED. Tidak membuat branch V1, tidak mengubah produksi.
- GEMINI-1: audit engine 8 game klasik, enam AI, 27 kombinasi, hasil legal, recovery, Android. Pisahkan bukti Chromium/Android/HP fisik.
- GEMINI-2: audit UI dua tema, navigasi, aset lokal, audio, accessibility, ukuran, performa dan perangkat.
- HERMES-1: audit auth, role, ledger, coin/EXP, transaksi, backup/restore, anti-cheat, privacy, data/signing; tulis blocker dan threat model.
- HERMES-2: audit kontrak hybrid, Firebase/Supabase/Appwrite/Worker, staging, kuota, Rp0, migrasi dan kelayakan endpoint; jangan aktifkan billing/deploy.
- CHATGPT-1: koordinasi SHA, pekerjaan agen, deduplikasi, prioritas, dependensi, kepemilikan unit; audit kelengkapan bukti dan rekomendasikan fondasi kepada owner.
- CHATGPT-2: audit bukti CI, APK signing/upgrade, regression, QA/security dan HP fisik; verifikasi klaim PASS terikat SHA.
## Tahap B: initialization CODEX-1 (hanya setelah audit terverifikasi, SHA dan aktivasi diizinkan)
Upload satu ZIP. Prompt: "Baca seluruh ZIP Direct Upgrade. Audit non-Codex lengkap; saya menyetujui SHA [ISI SHA] dan aktivasi CODEX-1. Lakukan inisialisasi branch V1 dari SHA tersebut, V1-SPEC.md, indeks AGENTS.md dan dokumen lengkap, backup dan ownership. Laporkan SHA commit dan bukti. Jangan deploy, main merge, rilis, atau sentuh produksi." 
## Tahap C: tugas setelah SPEC disimpan dan mandat kerja diberikan
Untuk tiap agen yang tersedia: "Baca AGENTS.md, V1-SPEC.md, docs/v1/PROMPT-SEMUA-AGEN.md, V1-TASKS/NEXT/RESUME dan PROGRESS dari SHA SPEC yang dikonfirmasi. Kerjakan hanya ID tugas milikmu; branch/worktree terisolasi; berikan bukti, checkpoint dan rekomendasi integrasi. Jika tanpa akses tulis, berikan laporan/patch untuk integrator. Jangan mengklaim tulis/tes yang tidak terjadi."
- GEMINI-1: game/AI; GEMINI-2: UI/grafis/audio; HERMES-1: admin/auth/economy dan security; HERMES-2: hybrid/optimasi; CHATGPT-1: koordinasi/spec/ownership; CHATGPT-2: QA/review.
- CODEX-1: integrator tunggal dan implementasi inti di unit yang ditetapkan.
- CODEX-2: siaga; setelah izin terpisah, unit build/CI/perbaikan yang tidak berbenturan. Tidak membuat branch paralel yang menulis file sama.
Tidak menggunakan semua agen sekaligus jika limit atau akses tidak memungkinkan. Integrasi dan beta/rilis tetap berizin.
