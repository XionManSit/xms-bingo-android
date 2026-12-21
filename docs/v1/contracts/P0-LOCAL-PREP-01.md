# P0-LOCAL-PREP-01 · Persiapan QA lokal CODEX-2

Status **PASS untuk harness sintetis dan inventaris statis**. Menunggu review CHATGPT-1.

## Handover dan cakupan

Mandat awal tercatat di ai-team-sync pada `61610026c698ffa3f882fc731f2d4cc860e1de85`. Pemilik mengganti sementara CODEX-1 dengan CODEX-2 untuk unit ini. Satu penulis dan agen lain standby. Checkout V1 terpisah dari WIP V156.

Kandidat dimulai pada `66dc8d86f44e544131ef3c8914819a87145515f3`, turunan fondasi `78124d020854498b6a82b1564aa40fae8f58fe56`. Riwayat GitHub memperlihatkan INIT, P0-CONTRACT-01 dan P0-H0-VERIFY-01 selesai pada cakupan dokumentasinya. Saya tidak menemukan commit P0-LOCAL-PREP-01 atau laporan CODEX-1 baru pada kandidat maupun repo koordinasi yang tersedia. Hasil lokal CODEX-1 di luar checkout yang tersedia tidak dapat diverifikasi. Bukti terdahulu dipakai sebagai baseline.

Perubahan terdiri dari fixture dan tes di `tools/v1/local-prep/`, laporan ini, dan empat dokumen checkpoint V1. Fixture dibuat dari nol dengan UID, email, saldo, dan catatan transaksi dummy.

## Pengujian lokal

```sh
unshare -Un sh -c 'test -z "$(awk "NR>1 { print }" /proc/net/route)" && node --test --test-isolation=none --test-reporter=tap tools/v1/local-prep/local-prep.test.cjs'
```

Namespace proses hanya menampilkan perangkat loopback dengan nol paket dan tidak memiliki rute eksternal. Node standard library saja. Hasil TAP menunjukkan 7 lulus, 0 gagal, 0 skip.

| Cakupan fixture | Harapan dan hasil |
|---|---|
| Proyeksi M01/M11 | **PASS**. Allowlist pada level atas dan objek bertingkat. UID internal, role, saldo, email, perangkat, login dan transaksi dikeluarkan. Bagian ranking, statistik dan rekor mengikuti flag masing-masing. |
| Akses dan bentuk PATCH | **PASS**. Akses privat hanya pemilik dengan sesi dummy aktif. Sesi kosong atau nonaktif dalam model, blokir, input nonobjek, dan field terlarang ditolak. Validator contoh hanya memakai username dan avatar, sehingga sampel tidak menutup seluruh kontrak PATCH. |
| Rekonsiliasi QA-05 | **PASS**. Tiga record dan dua UID dipertahankan. Saldo tersedia, cadangan, EXP dan poin dihitung terpisah per UID. Total sintetis berturut-turut 27, 5, 245 dan 18. Impor ulang dalam urutan berbeda menambah nol record. |
| Konflik dan invariants | **PASS**. UID salah, orphan, pemetaan ambigu, ID ganda dalam satu batch dan angka di luar bentuk aman ditolak. Replay dengan nilai berubah menolak seluruh batch dan menyisakan state sebelumnya. |
| Firebase Auth, Rules/RLS, ledger, cloud staging, build, upgrade APK, cutover dan rollback staging | **NOT RUN**. Tes hanya membuktikan perilaku model kontrak di memori. H0 operasional, izin provider, akses Cloudflare dan biaya produksi tetap **BLOCKED/UNKNOWN**. |

## Data dan migrasi berikutnya

Rencana asli terdapat dalam [P0-MIGRATION-QA](P0-MIGRATION-QA.md). Sebelum migrasi staging yang berizin, cocokkan snapshot dan watermark sumber, karantina UID tanpa pemetaan, cocokkan per UID/domain dan total saldo/cadangan/EXP/rekor, lalu ulangi batch dengan kunci sumber yang sama. Pemeriksaan cutover memerlukan fence epoch untuk satu penulis. Rollback setelah mutasi harus mencegah dua penulis dan mengulang transaksi sah dengan ID asli. Cakupan fixture ini sebatas identitas, jumlah, nilai dummy dan retry, sehingga restore lintas layanan, cutover, rollback serta perlindungan akun masih harus diuji pada tahap yang ditentukan.

## Inventaris dependensi dan reproducibility

| Komponen | Teramati |
|---|---|
| Node dan npm | Node `24.22.3`, npm `11.19.1`. Root meminta Node >=22 dan Functions mendeklarasikan Node 22. Versi uji dicatat untuk mengulang harness secara identik. |
| Java | OpenJDK `21.0.13` tersedia. |
| Android SDK | Salinan cache berisi platform API 36 revisi 2, platform-tools 37.0.3, build-tools 35.0.0 dan 36.0.0. Inventaris dari metadata berkas, tanpa mencoba SDK manager atau emulator. |
| Gradle | Cache distribusi memuat berkas Gradle 8.14.3. Belum diverifikasi dengan menjalankan Gradle. Checkout tidak memuat wrapper Android yang sudah dibuat. |
| Paket | `package.json` root tanpa lockfile yang dilacak. `functions/package.json` dan `functions/package-lock.json` dilacak. Capacitor versi 8.0.0 pada root. Bukti resolusi transitive root tidak tersedia. |

Untuk mandat build kelak, tetapkan versi persis toolchain dan root dependency lock yang ditinjau, lalu tunjukkan instalasi dari lockfile dan hasil build terisolasi pada checkout bersih. Simpan provenance commit, SDK, wrapper Gradle dan aset. Inventaris ini tidak menjalankan instalasi, build APK, atau job CI. Biaya tambahan pekerjaan lokal Rp0. Status biaya operasi mengikuti [P0-H0-VERIFY-01](P0-H0-VERIFY-01.md).

## Checkpoint

Enam belas workflow diperiksa statis. Push kandidat V1 tidak cocok dengan filter branch push mana pun. Metadata rilis memiliki `publish=false`. P0 ini selesai untuk review CHATGPT-1. Tugas implementasi, pengujian cloud dan akses Cloudflare menunggu mandat.
