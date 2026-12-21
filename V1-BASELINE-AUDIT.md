# Audit fondasi V1

Fondasi yang disetujui adalah commit `78124d020854498b6a82b1564aa40fae8f58fe56` pada `hermes-v156-worker-fix`. HEAD source cocok saat preflight. Enam laporan audit pengganti disimpan di [docs/v1/audits](docs/v1/audits). Audit awal V156 disimpan sebagai riwayat. Konfirmasi WIP aman berasal dari pemilik dan tercatat pada checkpoint koordinasi. V1 memakai worktree terpisah dari draf V155.

| Keputusan | Komponen | Bukti, dependensi dan batas |
|---|---|---|
| REUSE | Dasar Worker persisten, mesin papan dan aset lokal | Mulai dari SHA Hermes. Probe Android [50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231) memakai `de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4`. Selisih ke SHA fondasi berisi dokumentasi dan bukti. Regresi 13 game dan 27 kombinasi AI masih terbuka, M02/M03/M10. |
| FIX-IN-V1 | Pemulihan room, reautentikasi admin, moderasi, lockfile, kontrak migrasi | Temuan source dan keterbatasan tercatat di audit. Uji runtime sintetis, stabilitas build, UID/data, signing dan versi Android diperlukan saat mandat berikut, M01/M02/M06/M11/M12. |
| REPLACE | Jalur saldo, hasil dan pemisahan layanan sesuai SPEC | Endpoint koin fondasi belum aktif. M04/M05/M07/M08/M11 perlu kontrak backend tepercaya, staging, rollback dan kuota Rp0 yang terukur. |
| RETIRE | Entri katalog di luar scope V1 dan fungsi historis yang dibatalkan | Hanya rencana pengurangan permukaan UI sesuai Scope Lock. Pertahankan akun, data dan riwayat. M03/M09/M13. |
| BLOCKED | Distribusi, ekonomi online V1 dan perubahan produksi | Belum ada build V1, signed upgrade dari fondasi Hermes, APK scan, uji perangkat, validasi kebijakan provider atau kapasitas staging V1. |

Preflight statis mencakup 16 workflow pada SHA fondasi. Push cabang V1 tidak cocok dengan pemicu yang ada. Hasil CI historis hanya berlaku pada SHA dan skenario asalnya.
