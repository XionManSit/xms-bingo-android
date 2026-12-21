# V1 Direct Upgrade — Audit pengganti Hermes 2
Tanggal 21 Desember 2026 WIB. Repo XionManSit/xms-bingo-android.
Kandidat V156: 51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc, sama dengan G1/G2/H1.
Status: audit read-only arsitektur, bukti biaya, kuota publik, dan branch Hermes selesai untuk lingkup dokumen/source yang dapat diperiksa. Integrasi Hybrid Cloud dan biaya produksi Rp0 belum terverifikasi. Tidak ada akses dashboard privat atau perubahan billing, deploy, data, GitHub, maupun aktivasi Codex.

## Temuan baru — branch Hermes
- Branch hermes-v156-worker-fix HEAD 78124d020854498b6a82b1564aa40fae8f58fe56; dibanding kandidat V156 terdapat 3 commit ahead, 0 behind, 17 file berbeda (implementasi/packaging Worker, probe/test, workflow, checkpoint).
- [Compare](https://github.com/XionManSit/xms-bingo-android/compare/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc...78124d020854498b6a82b1564aa40fae8f58fe56).
- [HERMES-HANDOVER.md](https://github.com/XionManSit/xms-bingo-android/blob/78124d020854498b6a82b1564aa40fae8f58fe56/HERMES-HANDOVER.md) menyatakan Worker persisten per sesi, init/ready/move/result/error, korelasi ID sesi/request, penolakan pesan basi/duplikat, teardown, watchdog startup dan computation terpisah. Bukti Termux tersimpan: protokol 8 langkah legal berurutan source/bundle, 6×4 level, regresi taktik dan paired duels.
- [Workflow run 50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231) job Android dan langkah build debug serta exercise WebView success diverifikasi langsung. [Ringkasan evidence](https://github.com/XionManSit/xms-bingo-android/blob/78124d020854498b6a82b1564aa40fae8f58fe56/evidence/v156-worker-android-50604160231.txt) mencatat source run de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4 (BUKAN HEAD 78124d...), AVD API36/WebView133, 61 detik, 17 papan, 12 balasan Catur legal dalam tiga sesi, maksimum 602 ms, 0 timeout/crash/ANR; artifact upload sengaja dilewati. rAF p95 933.4 ms, max 3050.1 ms bukan compositor FPS. HP fisik, signed upgrade, soak panjang dan failure injection masih terbuka.
- Rekomendasi kepada ChatGPT-1/integrator: review ketiga commit, periksa diff SHA run vs HEAD dan pilih patch yang relevan pada V1 setelah persetujuan. Jangan buang perbaikan ini, tetapi jangan otomatis menjadikan HEAD Hermes baseline final atau menandai QA selesai. Worker ini adalah Web Worker AI di Android, BUKAN Cloudflare Worker gateway.

## Arsitektur dan gap
[Dokumen biaya](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/V156-COST.md) dan [API](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/V156-API.md) menunjukkan V156 memakai Firebase Auth/RTDB dan internal Firestore yang diuji emulator. [firebase.json](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/firebase.json) menempatkan Functions dan emulator di loopback. [xms-wallet155.js](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/xms-wallet155.js) endpoint=null. Demo internal bukan layanan aktif APK. [Protokol demo](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/evidence/v156-demo-slot-coalesced.txt) 30 putaran unik, 30 coalesced replay, 0 busy/503 pada sampel terakhir, p95 312 ms loopback; tidak menyatakan jaringan/biaya produksi.
Pencarian branch v1-ultimate-arena-candidate tidak mengembalikan branch. Pembacaan langsung path kandidat V156 wrangler.toml, wrangler.jsonc, worker/package.json, worker/src/index.js, supabase/config.toml, appwrite.json, V1-HYBRID-STATUS.md, V1-HYBRID-TEST.md tidak menemukan file. Ini bukan inventaris seluruh repo atau seluruh proyek eksternal, hanya path yang diperiksa. Tidak ada bukti integrasi hybrid di source yang ditinjau.

| Domain | Target V1 | Keputusan |
|---|---|---|
| Firebase Auth, RTDB room/presence | Pertahankan Firebase Spark; UID tetap | REUSE/fix listener, Rules, auth, verifikasi email, kapasitas; jangan sentuh produksi |
| Koin/EXP/ranking/rekor/ledger | Supabase PostgreSQL | Implement schema/RLS/SQL transaksi atomik/idempotent, constraints, audit; migrasi dry run; sumber kebenaran tunggal |
| Chat/DM/notifikasi/laporan | Appwrite | Implement permission per record/room, projection outbox dan retry; periksa 1 TablesDB dan kuota bersama |
| Trusted gateway, auth JWT, rate limiting | Cloudflare Workers | Implement staging dan kontrak API, validasi JWT issuer/audience/expiry/signature, kontrol akses dan replay, CPU/subrequest limits, server secrets |
| Source, APK build dan update | GitHub | REUSE workflow kandidat dengan audit signing, artifact retention dan provenance; repo public |
| APK / transaksi resmi | Terhubung gateway | BLOCKED sampai bukti staging, validasi legal/provider, kuota dan owner approval; tetap fail closed |

## Free tier resmi — diverifikasi publik 21 Desember 2026
- Firebase [pricing](https://firebase.google.com/pricing), [RTDB limits](https://firebase.google.com/docs/database/usage/limits): Spark 100 simultaneous connections, 1 GB stored, 10 GB downloaded/bulan. Koneksi bukan jumlah total akun; dapat mencakup tab/perangkat/server. [Functions](https://firebase.google.com/docs/functions/get-started) deploy membutuhkan Blaze; jangan aktifkan.
- [Supabase pricing](https://supabase.com/pricing): Free 500 MB database, 5 GB egress dan 5 GB cached egress, 50.000 MAU, 2 proyek aktif, proyek dapat pause setelah 1 minggu inactivity. Perhitungan ledger/index, kapasitas storage dan recovery harus dibuktikan.
- [Appwrite pricing](https://appwrite.io/pricing): Free 2 proyek, 1 TablesDB/proyek, 500.000 DB reads, 250.000 DB writes, 5 GB bandwidth, 2 GB storage, 75K MAU; limit bersama antarproyek, pause setelah 1 minggu inactivity. Periksa dashboard billing/period/reset, Realtime serta fanout, bukan sekadar jumlah API call.
- [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/): Free 100.000 request/hari, 10 ms CPU per HTTP request dan cron, 50 subrequest/request, 5 cron triggers per account. Gateway JWT, network calls dan expiry batch harus sesuai plafon. Jangan aktifkan Paid atau menghindari limit.
- [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage), [plan details](https://docs.github.com/en/billing/concepts/product-billing/github-actions): GitHub connector mengonfirmasi repo public. Standard runner gratis untuk repo public; artifact/Packages storage dan runner besar memiliki aturan/kuota tersendiri. Billing pribadi belum dilihat; jangan klaim biaya aktual Rp0. Pertahankan APK signed privat/terenkripsi, deduplikasi CI, jangan unggah secret. Hindari publikasi APK otomatis.
- Semua provider: paket publik bukan konfirmasi paket akun milik owner. Akses dashboard/URL live, penerimaan ketentuan penggunaan untuk game slot koin virtual nonredeemable, kuota aktual, status region/idle, policy dan billing belum diperiksa/dikonfirmasi. Jangan buka pembayaran/upgrade. Bila provider tidak kompatibel, BLOCKED; minta keputusan.

## Kapasitas — ilustrasi matematis, bukan hasil load test
100 koneksi RTDB Spark adalah batas keras jika semua 500 pengguna terhubung bersamaan ke database yang sama; 500 akun terdaftar bukan 500 koneksi bersamaan. Jangan menjumlahkan kuota masing-masing provider.
Jika satu request Worker setiap 30 detik per pemain selama satu jam, 50/100/200/300/500 pemain memberi 6.000/12.000/24.000/36.000/60.000 request; contoh 500 pemain aktif dua jam 120.000, melampaui 100.000/hari bahkan sebelum transaksi. Ini contoh asumsi, bukan pola traffic aktual; lakukan per-domain routing tanpa polling/round-trip yang redundan, jangan mengurangi otorisasi server. Uji kapasitas 50, 100, 200, 300, 500 sesuai koneksi layanan; jika 200+ koneksi RTDB serentak diperlukan, target tidak kompatibel dengan satu Spark DB, minta keputusan produk (jangan menambah akun untuk mengakali kuota). 
V156 cost model dari source: spin baru 5 read + 4 write dokumen Firestore sebelum retries; 1.000 spin, 100 replay, 100 reconcile = 5.200 read + 4.000 write. Model ini tidak dipakai untuk mengklaim kuota Supabase; ukur rows/index/bytes/SQL latency aktual.

## Gerbang H0–H8 yang dibawa ke V1
H0: verifikasi owner punya Free pada Firebase/Supabase/Appwrite/Worker, endpoint/region, kuota, kebijakan dan izin akses minimum via dashboard resmi. Tidak meminta API key/token di chat.
H1: kontrak API, mapping UID, authoritative store per domain, schema/RLS/permissions, threat model, batas saldo; satu store untuk transaksi, outbox ke Appwrite, tanpa dual write. 
H2: gateway staging Worker, verify Firebase JWT dan rate limit, ukur CPU/requests/subrequests/latency.
H3: Supabase transaksi SQL atomik, idempotensi, integer, audit/reconcile, no direct ledger writes, test role & cross UID.
H4: Appwrite chat dan inbox permissions, fanout/retention/pagination, replay safe.
H5: APK staging terhubung gateway dengan synthetic user, version validation, fail closed saat putus; dashboard quota real (unknown jika tidak ada). Warning thresholds 50/70/80/90/100% sesuai SPEC, hentikan noncritical sebelum batas, jaga transaksi/pending.
H6: migrasi dry run dari snapshot sintetis/authorized, checksum, rekonsiliasi UID/saldo/EXP/history dan rollback; single writer cutover, lindungi signing/package/data lama. Backup terenkripsi dan key terpisah. 
H7: uji per provider, 50–500 target kapasitas yang feasible, 72h expiry + refund offline terjadwal, failures/retries/duplicate, resource limits, APK signed dan HP fisik, bukti biaya aktual. 
H8: beta/rilis hanya owner approval. Tidak ada rilis V156 yang diwajibkan. Semua target Rp0 dan kapasitas belum PASS.

## Batas audit
Tidak ada akses akun privat cloud, tidak membuka Worker endpoint yang belum disetujui, tidak menguji live staging/gateway, tidak menjalankan transaksi, tidak deploy, tidak membuat branch V1, tidak mengaktifkan Codex, tidak menambah layanan berbayar. Hasil CI Android Hermes mempunyai SHA berbeda dan perlu review/retest sebelum pewarisan. Audit fondasi keseluruhan masih menunggu ChatGPT-1 dan ChatGPT-2.
