# Pengujian V1-INIT-01

## M02-B-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Kode teruji `7488ed60822e23675b2304905daf863cb8de9bfc` setelah fast-forward. Node `v24.22.3`. **143 PASS** (125 regresi + 18 M02-B), 0 fail, 0 skip, 0 cancelled, 0 todo. Kasus kursi sintetis dan undangan lama lulus. Tidak ada perubahan kode pada checkpoint ini.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{budget,gateway,ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs tools/v1/qa/*.test.cjs tools/v1/multiplayer/*.test.cjs
```

Multiplayer/provider nyata, runtime aktif, CI dan APK berstatus **NOT RUN**. Biaya runtime dan rilis tetap **BLOCKED**.

## M02-B-HOTFIX-01 · PASS lokal · WAIT_REVIEW_CHATGPT_1

**143 PASS**, 0 gagal, skip, cancelled, dan todo pada Node v24.22.3. Kasus sebelumnya kini melewati penyiapan undangan serta menegaskan penolakan `INVITE_UNAVAILABLE` ketika kursi masih tersedia dan undangan belum kedaluwarsa. Perintah di kontrak M02-B. [Kontrak dan bukti](docs/v1/contracts/M02-B.md).

## M02-B · STOP · Tes gagal

Run terakhir Node v24.22.3, 143 tes, 142 PASS, 1 FAIL, 0 skip. Kasus `M02-B does not revive a departed inviter’s pending invitation after rejoining` berhenti dengan `ROOM_FULL` saat menyiapkan undangan, karena fixture berkapasitas dua telah berisi dua anggota. Perilaku setelah keluar/bergabung kembali belum dievaluasi. Log `/workspace/M02-B-test.tap`.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{budget,gateway,ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs tools/v1/qa/*.test.cjs tools/v1/multiplayer/*.test.cjs
```

## M02-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Kode teruji `d17900ed9cbd0dbb377867b464d0912faafd2c55` setelah fast-forward lokal. Node `v24.22.3`. **125 PASS** (111 regresi + 14 M02-A), 0 fail, 0 skip, 0 cancelled, 0 todo. Checkpoint ini tidak mengubah kode.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{budget,gateway,ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs tools/v1/qa/*.test.cjs tools/v1/multiplayer/room-domain.test.cjs
```

Multiplayer/provider nyata, game E2E, dan runtime **NOT RUN**. Biaya runtime dan kesiapan rilis tetap **BLOCKED**. Simulasi tidak menciptakan mode offline aplikasi.

## M02-A · WAIT_REVIEW_CHATGPT_1

**125 PASS**, 0 gagal/skip pada Node v24.22.3. Sesi dicabut, binding yang salah, data rusak, gap, replay konflik dan kegagalan audit diuji. Runtime multiplayer, provider, game E2E, perangkat dan APK **NOT RUN**. [Kontrak dan bukti](docs/v1/contracts/M02-A.md).

## M13-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Kode teruji `a0120cc88a2b11f08f41e8e023b421f39d82cba1` setelah fast-forward; checkpoint ini tidak mengubah kode. Node `v24.22.3`. **111 PASS** (98 fondasi + 13 M13-A), 0 fail, 0 skip, 0 cancelled, 0 todo.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{budget,gateway,ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs tools/v1/qa/*.test.cjs
```

Verifier foundation mengonfirmasi bukti SHA dan TAP dalam ZIP serta hasil gate yang sama dengan paket review. Provider, runtime gateway/cache, pemulihan data, signing/upgrade dan perangkat tetap NOT RUN. Biaya runtime dan rilis tetap BLOCKED.

## M13-A · WAIT_REVIEW_CHATGPT_1

**111 PASS**, 0 gagal/skip pada Node v24.22.3. Runner per suite membuktikan 98 regresi fondasi dan verifier mencocokkan SHA, fingerprint matriks, digest serta hitungan TAP. 13 tes tambahan memeriksa validator/gerbang/recovery. Paket review membawa bukti SHA final; provider/CI/runtime/APK belum diuji. [Perintah verifikasi](docs/v1/contracts/M13-A.md#pencatatan-dan-validasi).

## M08-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Kode teruji `92c8ac3169c6ab8d8b665b46505b9a0afd23f47e` setelah fast-forward lokal. Node `v24.22.3`. **98 PASS** (83 regresi dan 15 tes M08-A), 0 fail, 0 skipped, 0 cancelled, 0 todo. Checkpoint tidak mengubah kode.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{budget,gateway,ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs
```

Provider nyata, kuota dan biaya akun runtime, integrasi cache ke runtime, CI, APK, deploy, dan rilis berstatus **NOT RUN**.

## M08-A · WAIT_REVIEW_CHATGPT_1

**98 PASS, 0 FAIL, 0 skip** pada Node v24.22.3. Uji mencakup penolakan kuota/biaya, meter invalid, pembatasan permintaan, cache TTL dan isolasi. Provider nyata serta runtime **NOT RUN**. [Kontrak dan bukti](docs/v1/contracts/M08-A.md).

## M07-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Kode teruji `09280879d05506f0ce1e96a8be823216eaeb91e5` setelah fast-forward lokal. Node `v24.22.3`. **83 PASS** (71 regresi dan 12 tes M07-A), 0 fail, 0 skipped, 0 cancelled, 0 todo. Checkpoint tidak mengubah kode.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{gateway,ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs
```

Provider nyata, mutasi ledger, restore atau migrasi nyata, runtime, CI dan APK berstatus **NOT RUN**.

## M07-A · WAIT_REVIEW_CHATGPT_1

**83 PASS**, 0 gagal/skip pada Node v24.22.3. Perintah dan cakupan tercatat di kontrak M07-A. Provider, restore/migrasi nyata, runtime, CI, dan APK berstatus **NOT RUN**. [Kontrak dan bukti](docs/v1/contracts/M07-A.md).

## M11-A-INTEGRATION-01 · PASS lokal · STOP untuk CHATGPT-1

Kode teruji `5cf8a5ec75a25366578b88b1d027e3077559b775` setelah fast-forward. Node `v24.22.3`. **71 PASS**, 0 fail, 0 skipped, 0 cancelled, 0 todo. Tidak ada perubahan kode pada commit checkpoint.

```bash
node --test --test-isolation=none --test-reporter=tap tools/v1/domain/{ledger,profile,security}/*.test.cjs tools/v1/local-prep/*.test.cjs
```

Provider autentikasi, direktori produksi, sink audit, runtime, CI, dan APK berstatus **NOT RUN**.

## M11-A · WAIT_REVIEW_CHATGPT_1

**71 PASS, 0 FAIL, 0 skip** pada Node v24.22.3. Auth provider, direktori dan sink audit runtime, integrasi, CI, dan APK **NOT RUN**. [Kontrak dan bukti](docs/v1/contracts/M11-A.md).

## M11-A · Bukti pemeriksaan awal

Regresi baseline 58 PASS, 0 FAIL, 0 skip. Tes M11-A NOT RUN. Lihat [perintah dan SHA](V1-RESUME.md).

## M05-A-INTEGRATION-01

**PASS lokal 58/58** setelah fast-forward `bea8e8d..65cd597` ke `v1-ultimate-arena-candidate` (Node `v24.24.0`, tanpa jaringan/dependency): 23 regresi lokal-prep, 19 M01-A/hotfix, 12 M05-A, dan 4 blok tes negatif M05-A-HOTFIX-01. Perintah: `node --test --test-isolation=none --test-reporter=tap tools/v1/domain/ledger/ledger-domain.test.cjs tools/v1/domain/profile/profile-domain.test.cjs tools/v1/local-prep/*.test.cjs`. M05-A hanya lulus sebagai **modul domain lokal**; persistensi, konkurensi, pencegahan rollback state, dan autentikasi backend nyata belum tervalidasi. H0 tetap BLOCKED/UNKNOWN; tanpa push/merge/runtime/build/CI. [Laporan](docs/v1/contracts/M05-A.md).

## M05-A-HOTFIX-01

**PASS lokal 58/58** Node `v24.24.0` tanpa jaringan/dependency: seluruh 54 tes sebelumnya dipertahankan dan 4 blok tes negatif hotfix ditambahkan (otorisasi penerima admin dan penolakan transfer antarpemain, integritas state/jurnal/receipt/store idempotensi/EXP serta penolakan bypass/tamper, reserved tidak dapat dibelanjakan/dikembalikan melebihi saldo tersedia dan state reserved invalid ditolak, sesi fail-closed untuk `signatureValid` ambigu/Promise/thenable). Tanpa push/merge/runtime/build/CI; H0 tetap BLOCKED/UNKNOWN. [Laporan](docs/v1/contracts/M05-A.md).

## M05-A

**PASS lokal 54/54** Node `v24.24.0`: 42 tes sebelumnya utuh dan 12 tes keamanan ledger/koin/EXP (akun nol, batas eksplisit, grant/admin self grant/reauth, return atomik, nonnegatif/overflow/versi, idempotensi, jurnal append-only, audit sinkron fail-closed, isolasi EXP, tanpa pembelian/pencairan). Tanpa jaringan/dependency/Firebase/runtime/build/CI; H0 tetap BLOCKED/UNKNOWN. [Laporan](docs/v1/contracts/M05-A.md).

## M01-A-INTEGRATION-01

**PASS lokal 42/42** setelah fast-forward integrasi `7c5a8ed` ke `v1-ultimate-arena-candidate` (Node `v24.24.0`): 23 regresi lama + 11 tes keamanan M01-A + 8 regresi hotfix. Perintah: `node --test --test-isolation=none --test-reporter=tap tools/v1/domain/profile/profile-domain.test.cjs tools/v1/local-prep/*.test.cjs`. Tanpa jaringan, dependency, Firebase, runtime, build atau CI. Catatan runtime: `auditHook` wajib dikonfigurasi dan sinkron mengembalikan `true` sebelum penggunaan runtime; H0 tetap BLOCKED/UNKNOWN.

## M01-A-HOTFIX-02

**PASS lokal 42/42** Node `v24.24.0`: 40 tes sebelumnya dipertahankan dan 2 regresi baru (audit hook fail-closed termasuk false/thenable rusak/error; committed store non-kosong ditahan karantina). Tanpa jaringan, dependency, Firebase, runtime, build atau CI; H0 tetap BLOCKED/UNKNOWN. [Laporan](docs/v1/contracts/M01-A.md).

## M01-A-HOTFIX-01

**PASS lokal 40/40** Node `v24.24.0`: 34 tes sebelumnya dipertahankan dan 6 regresi hotfix (block index wajib, audit sinkron, clock wajib, overflow versi, bentrok UID + committed opaque, issuer/audience exact-match kompatibel provider). Tanpa jaringan, dependency, Firebase, runtime, build atau CI; H0 tetap BLOCKED/UNKNOWN. [Laporan](docs/v1/contracts/M01-A.md).

## M01-A

**PASS lokal 34/34** pada Node `v24.24.0`: 23 regresi lama utuh (7 PREP-01 + 16 QA-02) dan 11 tes keamanan modul domain profil nyata. Cakupan: DTO publik/privat, tipe rusak, sesi dummy/claim boundary, reauth 300/301, staf default-deny dan audit hook redaksi, blokir dua arah lookup/search, PATCH versi/allowlist/visibilitas, perlindungan field sensitif, karantina bentrok UID. Tanpa jaringan, dependensi, Firebase, runtime, build atau CI. Batas: model murni, bukan verifikasi JWT/Auth nyata; H0 tetap BLOCKED/UNKNOWN. [Laporan](docs/v1/contracts/M01-A.md).

## P0-LOCAL-QA-02

**PASS sintetis: 23/23**, 7 regresi lama dan 16 tambahan, tanpa jaringan atau instalasi. DTO malformed, block dua arah, auth dummy, reauth, staff, versi PATCH, karantina UID, restore, watermark, crash, fence dan rollback. [Matriks expected/actual dan limit](docs/v1/contracts/P0-LOCAL-QA-02.md). Runtime/Auth nyata/Rules/RLS, backup terenkripsi, staging, build dan rilis NOT RUN; H0 BLOCKED/UNKNOWN.

## P0-LOCAL-PREP-01

Harness Node sintetis tanpa rute jaringan **PASS 7/7**. Proyeksi DTO, input tak sah, UID, rekonsiliasi, replay, dan penolakan batch konflik diperiksa. Runtime aplikasi, layanan cloud, cutover/rollback staging, biaya operasional dan build APK **NOT RUN** atau **BLOCKED** sesuai [laporan](docs/v1/contracts/P0-LOCAL-PREP-01.md).

## P0-H0-VERIFY-01

| Pemeriksaan | Status | Bukti |
|---|---|---|
| HEAD, ancestry, SPEC, workflow | PASS statis | Basis e7c6581, worktree bersih sebelum edit. Enam belas workflow diperiksa tanpa trigger push V1. |
| Sumber publik lima layanan | PASS baca-saja | URL dan tanggal akses dalam [laporan H0](docs/v1/contracts/P0-H0-VERIFY-01.md). |
| Repo aplikasi | PASS metadata | GitHub publik dan HEAD kandidat terverifikasi. |
| Plan akun, billing, penggunaan, akses dan kebijakan untuk use case | UNKNOWN / BLOCKED | Bukti dashboard dan penilaian legal/provider belum tersedia. |
| Load, runtime, staging, build, deployment | NOT RUN | Tidak ada tes proyek live. |

## P0-CONTRACT-01

| Pemeriksaan | Status | Bukti |
|---|---|---|
| SHA, ancestry dan master | PASS statis | HEAD b5efe12, leluhur Hermes dan SHA-256 master cocok. Worktree bersih sebelum edit. |
| Workflow dan metadata | PASS statis | Enam belas YAML diperiksa. Tidak ada pemicu push untuk V1. Metadata publish=false. |
| Pemetaan path | PASS statis | Inventaris fondasi, empat temuan audit dan gap lockfile ditinjau. |
| Akses, paket, kuota dan kebijakan | UNKNOWN / BLOCKED | Bukti dashboard akun dan kapasitas aktual belum tersedia. |
| Runtime, QA, migrasi, rollback, build dan HP | NOT RUN | Kriteria penerimaan terdokumentasi. |

## Riwayat inisialisasi

| Pemeriksaan | Status | Cakupan |
|---|---|---|
| Integritas ZIP | PASS | 20 entri, semua 19 item pada manifest cocok. |
| Master dan dokumen | PASS | `cmp` master utuh dan SHA-256 terhadap manifest. Enam audit dan dokumen pendamping tersimpan. |
| Fondasi dan pemicu CI | PASS statis | SHA fondasi sama dengan HEAD Hermes. Enam belas YAML, tanpa trigger push atau create untuk V1. |
| Runtime, keamanan aplikasi, APK, signing, upgrade, staging dan HP fisik | NOT RUN | Inisialisasi hanya dokumentasi. Audit historis tidak mengisi status pengujian V1. |
