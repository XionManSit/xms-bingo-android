# P0-LOCAL-QA-02 · QA sintetis lokal · WAIT_REVIEW_CHATGPT_1

Mandat koordinasi: `77aca7a764773005c6db196964c2bbd03c0a0cc2`.
Baseline kandidat: `5ffa141e7106aff60497a02dd58fd26952e6d592`, parent `66dc8d86f44e544131ef3c8914819a87145515f3`. Compare fondasi `78124d020854498b6a82b1564aa40fae8f58fe56` menunjukkan ahead 5/behind 0. Satu unit QA, tidak membuka H2–H8.

## Preflight dan batas eksekusi

HEAD koordinasi dan kandidat dibaca langsung via konektor GitHub. Git CLI ke github.com gagal verifikasi sertifikat, sehingga tidak dinonaktifkan TLS. Workspace baru kosong; dibuat snapshot lokal terpisah dari enam blob yang diambil pada SHA baseline (dua file harness dan empat checkpoint), masing-masing cocok dengan Git blob SHA, lalu status lokal bersih sebelum perubahan. Ini bukan checkout repo penuh dan WIP perangkat agen lain tidak dapat diinspeksi. Perubahan remote harus berbasis tree/parent kandidat asli dengan update ref non-force dan expected SHA. Enam belas workflow dibaca; pemicu push hanya main/V153/V155/V156/Worker, bukan cabang V1; workflow_call/dispatch tidak dipicu manual. Metadata rilis publish=false. Koordinasi tidak memiliki folder .github/workflows pada SHA mandat (404).

Dua file lama tidak berubah. Satu file baru `tools/v1/local-prep/local-qa-02.test.cjs` memuat model dan 16 tes tambahan, seluruhnya Node standard library dan data dummy. Tidak ada jaringan pada proses uji, instalasi, cloud, data pemain, runtime, workflow, lockfile, build, signing, CI dispatch, deploy atau rilis.

## Bukti tes

Node 24.24.0, npm 11.21.3 (hanya baca versi).
Perintah standar (jalankan di lingkungan tanpa jaringan):
```sh
node --test --test-isolation=none --test-reporter=tap tools/v1/local-prep/*.test.cjs
```
Di executor ini `unshare -n` ditolak OS. Sebagai pengganti, launcher lokal sementara Python ctypes dengan libseccomp.so.2 bawaan host memblokir syscall socket/socketpair/connect/bind/listen/accept/accept4/sendto/sendmsg/sendmmsg/recvfrom/recvmsg/recvmmsg/io_uring_setup dengan EPERM, menutup descriptor 3–1023, lalu exec Node. Probe socket AF_INET ditolak EPERM sebelum pengujian. Tidak ada paket baru; launcher bukan dependensi harness. Metode namespace lama tidak diklaim. Pengulangan di host yang mendukung namespace dapat memakai `unshare -Un` sesuai P0-LOCAL-PREP-01.

TAP aktual: **23 tes, PASS 23, FAIL 0, skip 0, cancelled 0** (43,2 ms pada eksekusi ini, bukan metrik runtime). Tujuh tes lama regresi utuh dan 16 tambahan lulus.

| TAP | Harapan | Aktual |
|---|---|---|
| 1–7 regresi | DTO allowlist/nested, visibilitas, owner, bentuk PATCH, UID, replay dan batch atomik model | PASS 7/7; fixture tetap 3 record/2 UID, agregat 27/5/245/18. |
| 8–9 DTO | Scalar/nested/flag rusak menolak proyeksi; objek marker privat tidak bocor | PASS; input malformed melempar error; nested allowlist pada data valid. |
| 10 privasi | Blokir kedua arah menutup lookup dan search | PASS; lookup ditolak, hasil search kosong. |
| 11–12 auth/reauth | Klaim dummy salah/cabut/kedaluwarsa/unknown ditolak; batas 300/301 detik, role dan refresh | PASS; 300 diterima, 301 ditolak; role salah/revoked ditolak. |
| 13 staf | Default deny, contoh scope/purpose sempit dengan audit tanpa data sensitif | PASS; hanya username keluar untuk contoh review, audit satu record; owner tetap dapat DTO privat. |
| 14 PATCH | Versi stale, lintas UID, kolom privat dan input malformed ditolak tanpa mutasi | PASS; versi 7→8, stale conflict, prior identik. |
| 15–16 UID | Multi-source satu UID, sumber ambigu/orphan/UID hilang dikarantina fail-closed | PASS; seluruh batch ditahan, urutan mapping tidak mengubah hasil karantina; state sebelumnya utuh. |
| 17 restore | Checksum, schema/watermark dan per-UID counter harus cocok | PASS; restore 2 record, total per UID cocok, tamper/schema/watermark salah ditolak. |
| 18 watermark | Delta berurutan; gap ditolak, replay identik nol tambahan, replay konflik ditolak | PASS; watermark 3, state asal utuh. |
| 19 crash | Sebelum commit tidak berubah; sesudah commit retry idempotent | PASS; dua record setelah retry, tidak ganda. |
| 20 fence | Tolak penulis lama, epoch stale dan fase read-only | PASS; hanya V1 dengan epoch aktual diterima. |
| 21 rollback sebelum mutasi | Restore snapshot dan buka satu penulis lama dengan epoch baru | PASS; stale writer ditolak, watermark 2 setelah transaksi baru dummy. |
| 22 rollback setelah mutasi | Replay ID asli dan rekonsiliasi counter | PASS; 3 record, agregat per UID A [17,2,38,5], B [4,1,5,1], replay tidak menggandakan. |
| 23 rollback negatif | Reverse mapping belum valid atau delta tidak lengkap tetap read-only | PASS; data tidak berubah, writer null, mutasi ditolak. |

## Batas bukti / keputusan terbuka

Model pengujian terpisah, tidak menguji runtime dan tidak memperbaiki empat temuan statis lama. Token hanya klaim dummy, bukan JWT/signature kriptografis atau lookup revocation sungguhan. Staff scope, pilihan konservatif karantina seluruh batch dan tipe data contoh adalah usulan harness, bukan aturan final; pemilik/CHATGPT-1 perlu memutuskan pemetaan sumber sah dan akses staf. Search adalah model satu hasil; privasi nyata/pagination belum terbukti. Crash hanya fault injection di memori, bukan crash proses/database; checksum mendeteksi perubahan fixture bukan autentikasi cadangan, dan enkripsi backup, restore lintas provider, waktu pemulihan nyata, concurrency, transaksi SQL, RLS, Firebase Rules, Auth, log runtime, cutover/rollback staging **NOT RUN**. Counter dummy bukan saldo pemain, ledger produksi, implementasi ekonomi atau simulasi fitur aplikasi. H0 operasional/policy/kapasitas/biaya Rp0 **BLOCKED/UNKNOWN**; Cloudflare ditunda. M01–M13 TODO/WAIT, H2–H8 belum dibuka.

## Rencana reproducibility (docs-only, mandat terpisah)

- Root package.json Node >=22 dan dependency langsung versi eksak; root package-lock belum ada menurut inventaris baseline. Functions lockfile v3 ada, engine Node 22. Jangan mengubah/manufaktur lockfile sekarang.
- Usulan setelah izin: tetapkan versi patch eksak Node/npm yang kompatibel dengan root/Functions (uji kesesuaian Node 22 dahulu, jangan menganggap Node 24 harness sebagai pin build), Java Temurin 21 patch eksak, SDK/API 36 dan build-tools 36.0.0/35.0.0 sesuai jalur, platform-tools, Gradle wrapper dengan distribusi dan checksum, dan Capacitor 8.0.0. Inventaris lama Gradle 8.14.3 belum terbukti dapat menjalankan build. Catat versi dan checksum aktual, pin runner/Actions SHA pada mandat supply-chain terpisah.
- Setelah persetujuan, buat lockfile root di checkout khusus dari manifest yang ditinjau, audit skrip dan integritas/transitive dependencies, lakukan review diff dan instalasi terkunci (npm ci) tanpa menyentuh Functions lockfile tanpa izin. Reproduksi instalasi dan build terisolasi dua kali, bandingkan fingerprint input, toolchain, dependency tree dan artefak; dokumentasikan nondeterminisme, SBOM dan risiko. CI/APK hanya dengan izin dan batas biaya yang terbukti. Tidak satu pun langkah instalasi/build dilakukan pada QA ini.

## Checkpoint

Biaya tambahan lokal Rp0 (tidak ada layanan berbayar atau Actions dipicu oleh tes); bukan jaminan biaya produksi. Kandidat hanya satu commit enam path whitelist (tes baru + laporan ini + empat checkpoint), parent baseline, tanpa perubahan runtime. Verifikasi remote SHA/compare/Actions sebelum laporan koordinasi final. STOP untuk review CHATGPT-1; tidak ada mandat tahap berikut.
