# Progres V1

## M02-B-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Persetujuan integrasi tercatat di koordinasi `57c2593ea425e208455b871ff9a1ca9b3ec32764`. Kandidat lokal maju tanpa konflik dari `cf40bbe7597950e0716c0e5b155207dfb17ddfa6` ke `7488ed60822e23675b2304905daf863cb8de9bfc`. Uji ulang **143/143 PASS** untuk fondasi dan lobby sintetis, termasuk kasus undangan lama. SPEC master V1 tetap utuh.

## M02-B-HOTFIX-01 · PASS lokal · WAIT_REVIEW_CHATGPT_1

Fixture sintetis undangan diberi satu kursi kosong. Setelah pengundang keluar dan bergabung kembali, undangan lama tidak muncul atau dapat diterima. **143/143 PASS**. Tidak ada perubahan kapasitas produksi. [Kontrak dan bukti](docs/v1/contracts/M02-B.md).

## M02-B · STOP · Tes gagal

M02-B **BLOCKED untuk review**. Run awal 142/142 PASS. Run terakhir setelah penambahan kasus undangan **142 PASS / 1 FAIL / 0 skip** dari 143 tes. Tidak ada keputusan runtime, matchmaking produksi, quit/forfeit, hadiah atau EXP.

## M02-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Mandat integrasi tercatat di koordinasi `b419e75692dfc7a1d1cedb323396b8c276dc9877`. Kandidat lokal di-fast-forward tanpa konflik dari `8dc691506b6f81d1a3a8b2ecff7e03f7ad9aa31f` ke `d17900ed9cbd0dbb377867b464d0912faafd2c55`. Uji ulang **125/125 PASS** untuk fondasi domain dan room sintetis lokal. V1 tetap full online.

## M02-A · WAIT_REVIEW_CHATGPT_1

M02-A lokal **PASS 125/125** (111 regresi + 14 tes positif/negatif). Snapshot room sintetis, sequence, deduplikasi dan reconnect tanpa pengaitan runtime. [Kontrak dan bukti](docs/v1/contracts/M02-A.md).

## M13-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Mandat integrasi tercatat di koordinasi `2517b9dea4ecdf0b9fe35f13cb5898daa61af078`. Kandidat lokal maju tanpa konflik dari `ecb429a875d8c2681a18ee58855688d08f0fb346` ke `a0120cc88a2b11f08f41e8e023b421f39d82cba1`. Uji ulang **111/111 PASS**. Gerbang rilis tetap BLOCKED.

## M13-A · WAIT_REVIEW_CHATGPT_1

M13-A lokal **PASS 111/111** (98 fondasi + 13 tes M13-A). Release **BLOCKED**. Lihat [matriks, inventaris gap dan gerbang](docs/v1/contracts/M13-A.md).

## M08-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Persetujuan integrasi lokal tercatat di koordinasi `769c27bce5e327037d1bba654da6835472a5b8fc`. Kandidat lokal maju tanpa konflik dari `2d2f1631a1586b74c0960582230b4e1693f43807` ke commit M08-A `92c8ac3169c6ab8d8b665b46505b9a0afd23f47e`. Uji ulang **98/98 PASS** untuk guard kuota/biaya, rate limit dan cache sintetis lokal.

## M08-A · WAIT_REVIEW_CHATGPT_1

M08-A lokal **PASS 98/98** (83 regresi tetap dan 15 tes baru). Kuota dan biaya akun runtime tetap belum terverifikasi. [Kontrak dan bukti](docs/v1/contracts/M08-A.md).

## M07-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Mandat pemilik dan review CHATGPT-1 tercatat di koordinasi `7cf8d57edad0cce92e111c65ae593f994ce4cb52`. Kandidat lokal maju tanpa konflik dari `76964fa781e9e17a9d4d110b84e10ade6bba0f46` ke commit M07-A `09280879d05506f0ce1e96a8be823216eaeb91e5`. Uji ulang **83/83 PASS** untuk gateway sintetis lokal.

## M07-A · WAIT_REVIEW_CHATGPT_1

M07-A lokal **PASS 83/83**, mencakup 71 regresi dan 12 tes baru. Cakupan terbatas pada dua jalur baca profil, sesi/peran, audit, dan percobaan ulang baca. Tidak ada provider atau backend nyata. [Kontrak dan bukti](docs/v1/contracts/M07-A.md).

## M11-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Dengan persetujuan pemilik dan CHATGPT-1, kandidat lokal di-fast-forward tanpa konflik dari `add3bb23cfe6ba128e72698c6358a54a50740ab9` ke `5cf8a5ec75a25366578b88b1d027e3077559b775`. Uji ulang **71/71 PASS** (58 regresi dan 13 tes keamanan). PASS berlaku untuk integrasi domain lokal. Kandidat remote tetap pada baseline.

## M11-A · WAIT_REVIEW_CHATGPT_1

M11-A selesai untuk domain lokal. **71/71 PASS** (58 regresi + 13 tes keamanan). H0 dan semua gate runtime tetap terbuka. [Kontrak dan bukti](docs/v1/contracts/M11-A.md).

## M11-A · BLOCKED

Pemeriksaan awal menemukan keputusan otorisasi yang belum tersedia. Regresi baseline 58/58 PASS. Lihat [checkpoint](V1-RESUME.md).

## M05-A-INTEGRATION-01 · WAIT_REVIEW_CHATGPT_1 (lokal, belum di-push)

M05-A + HOTFIX-01 (`4c4961d`, `65cd597`) diintegrasikan ke branch lokal `v1-ultimate-arena-candidate` via fast-forward dari `bea8e8d` tanpa konflik; remote GitHub diperiksa tetap `bea8e8d`. **58/58 PASS** ulang setelah integrasi (Node `v24.24.0`, tanpa jaringan/dependency). M05-A hanya lulus sebagai **modul domain lokal**; persistensi, konkurensi, pencegahan rollback state, dan autentikasi backend nyata belum tervalidasi. H0 tetap BLOCKED/UNKNOWN; belum push/merge ke main. [Laporan](docs/v1/contracts/M05-A.md).

## M05-A-HOTFIX-01 · WAIT_REVIEW_CHATGPT_1 (lokal, belum di-push)

Lanjutan `4c4961d0cd011abf85fc1d9fe5137ffa6d7b63c2` di branch `v1-m05a-ledger-domain`. Empat temuan review ditutup: `returnCoins` wajib verifikasi penerima admin via `adminAuthorizer` tepercaya (transfer antarpemain ditolak), integritas state/jurnal/receipt/store idempotensi/EXP dilindungi dan divalidasi urutannya, saldo `reserved` dilindungi (`coins - reserved`) dengan state reserved tidak valid ditolak, serta sesi fail-closed menolak `signatureValid` ambigu dan verifier async. **58/58 PASS** Node `v24.24.0` (54 tes lama dipertahankan + 4 blok tes negatif hotfix). [Laporan](docs/v1/contracts/M05-A.md). Belum push/merge; STOP menunggu review CHATGPT-1.

## M05-A · WAIT_REVIEW_CHATGPT_1 (lokal, belum di-push)

Modul domain ledger/koin/EXP murni `tools/v1/domain/ledger/ledger-domain.cjs` lulus **12/12 tes keamanan baru**; 42 regresi sebelumnya tetap PASS (total **54/54**). Mencakup akun nol, grant admin fresh reauth, Admin Self Coin Grant teraudit, return koin ke admin atomik, saldo nonnegatif/overflow/batas eksplisit, idempotensi dan konflik payload, versi, jurnal append-only, audit sinkron fail-closed, isolasi EXP dan penolakan field uang. [Laporan](docs/v1/contracts/M05-A.md). Branch lokal `v1-m05a-ledger-domain`; belum push/merge.

## M01-A-INTEGRATION-01 · WAIT_REVIEW_CHATGPT_1 (lokal, belum di-push)

M01-A + HOTFIX-01 + HOTFIX-02 (`235fcf6`, `84f6eb9`, `7c5a8ed`) diintegrasikan ke `v1-ultimate-arena-candidate` via fast-forward dari baseline `fca3149`; remote GitHub masih `fca3149`, tanpa konflik. **42/42 PASS** ulang setelah integrasi. Sebelum penggunaan runtime, `auditHook` wajib dikonfigurasi dan harus sinkron mengembalikan `true`; tanpa itu operasi ber-audit gagal tertutup. [Laporan](docs/v1/contracts/M01-A.md). Belum di-push/merge ke main; H0 tetap BLOCKED/UNKNOWN.

## M01-A-HOTFIX-02 · WAIT_REVIEW_CHATGPT_1_CHATGPT_2 (lokal, belum di-push)

Audit hook kini hanya menerima `true` sinkron dan gagal tertutup untuk false/thenable rusak/error; `committed` non-kosong ditahan `quarantine` (`committed-unverified`) tanpa menebak struktur. **42/42 PASS** (40 lama + 2 regresi). [Laporan](docs/v1/contracts/M01-A.md).

## M01-A-HOTFIX-01 · WAIT_REVIEW_CHATGPT_1_CHATGPT_2 (lokal, belum di-push)

Enam temuan review CHATGPT-1 ditutup: block index wajib/fail-closed, audit hook sinkron, clock wajib, overflow versi PATCH, bentrok UID mapping/incoming dengan `committed` opaque, issuer/audience kompatibel Firebase tetap exact-match. **40/40 PASS** (34 lama + 6 regresi). [Laporan](docs/v1/contracts/M01-A.md).

## M01-A · WAIT_REVIEW_CHATGPT_1_CHATGPT_2 (lokal, belum di-push)

Modul domain profil murni `tools/v1/domain/profile/profile-domain.cjs` lulus 11/11 tes keamanan; 23/23 regresi lama tetap PASS (total 34/34). DTO publik/privat, blokir dua arah, PATCH berversi + allowlist visibilitas, perlindungan field sensitif, staf default-deny + audit hook, karantina UID, dan interface klaim sesi. [Laporan](docs/v1/contracts/M01-A.md). Branch lokal `v1-m01a-profile-domain`, worktree terpisah, belum di-push/merge; runtime dan H0 tidak berubah.

## P0-LOCAL-QA-02 · WAIT_REVIEW_CHATGPT_1

Regresi lokal sintetis 23/23 PASS (7 lama + 16 baru); keamanan/privasi, konflik UID, restore, watermark, crash, fence dan rollback model. [Laporan dan batas bukti](docs/v1/contracts/P0-LOCAL-QA-02.md). H0 operasional BLOCKED/UNKNOWN; M01–M13 TODO/WAIT, H2–H8 belum dibuka.

## P0-LOCAL-PREP-01 · CODEX-2 selesai, tunggu review

Tujuh tes sintetis lulus untuk DTO, input dan rekonsiliasi migrasi UID. Pekerjaan terdahulu dipertahankan. Inventaris mencatat lockfile Functions tersedia dan root lockfile masih belum ada. [Laporan](docs/v1/contracts/P0-LOCAL-PREP-01.md)

## P0-H0-VERIFY-01 · Menunggu review

Dokumentasi dan kebijakan publik lima layanan ditinjau baca-saja. Status akun dan target Rp0 belum terbukti. Parameter transfer, ambang kuota, akses profil, saran dan retensi diperjelas. M01–M13 tetap TODO / WAIT. Lihat [bukti dan model M08](docs/v1/contracts/P0-H0-VERIFY-01.md).

## P0-CONTRACT-01 · Menunggu review CHATGPT-1

Kontrak H1, model ancaman dan rencana migrasi/QA tersimpan di [docs/v1/contracts](docs/v1/contracts). H0 sumber PASS statis. Paket, akses, kebijakan dan kuota efektif UNKNOWN. Implementasi M01–M13 tetap TODO / WAIT.

V1-INIT-01 menyimpan master, audit dan pembagian tugas. Byte master dan checksum isi paket cocok. Commit checkpoint memuat dokumentasi saja dan mempunyai orang tua langsung SHA fondasi Hermes. Lihat V1-TEST-REPORT.md untuk cakupan verifikasi. Handoff untuk review CHATGPT-1. Implementasi M01–M13 berstatus TODO / WAIT.
