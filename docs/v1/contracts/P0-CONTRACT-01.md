# P0-CONTRACT-01 · Kontrak lintas layanan V1

Baseline `b5efe125d98399ee10cad172110a99f1b099ee88`. Mandat koordinasi `d1a9aac886adb600e4b426b862d7108b6afb872e`. Rancangan H1 siap ditinjau. H0 lulus untuk identitas sumber dan inventaris statis. Akses, paket akun, kuota efektif, status izin provider untuk use case ini dan endpoint staging masih **UNKNOWN**. Batas publik lima provider telah ditinjau dalam [verifikasi H0](P0-H0-VERIFY-01.md). Integrasi cloud tetap **BLOCKED**.

## Penyelesaian dependensi P0

Satu kontrak ditinjau untuk M07/M11/M01/M05. Urutan penerimaan kontrak adalah batas layanan dan identitas M07, kebijakan otorisasi M11, pemetaan profil M01, lalu aturan transaksi M05. Simulasikan antarmuka tiap domain dengan fixture sintetis sebelum penulisan runtime diberi mandat. Hanya satu penulis kontrak. Kepemilikan modul tetap mengikuti [V1-TASKS](../../../V1-TASKS.md). Selesaikan M08 dan rencana QA M13 berdasarkan kontrak yang sama.

| Domain | Sumber otoritatif dan pemilik kontrak | Batas akses |
|---|---|---|
| Identitas dan sesi | Firebase Auth UID, M01/M11. Pemetaan profil V1 di Supabase melalui gateway, tanpa identitas login kedua. | UID berasal dari sesi terverifikasi. Pemetaan lama menurut UID, dengan review manual bila hilang atau ambigu. Nama/email dapat berubah. ID publik acak tidak menjadi kredensial. |
| Room, multiplayer dan presence | Firebase RTDB, M07 sebagai kontrak penyimpanan, M02 untuk state dan aturan room. | Rules menegakkan keanggotaan, tipe dan batas operasi. Gateway memvalidasi bukti hasil untuk transaksi EXP. Status room atau klaim kemenangan dari klien tidak langsung mengubah EXP. |
| Koin, ledger, EXP, ranking dan rekor | Supabase PostgreSQL, M05 untuk transaksi, M11 untuk hak akses. | Satu penulis tepercaya melalui operasi SQL terbatas. Ranking dan rekor berasal dari hasil tervalidasi, serta menyediakan proyeksi publik berhalaman. |
| Chat global/room, DM, notifikasi dan laporan | Appwrite, M07 untuk adapter, M11 untuk akses, M06 untuk operasi. | Gateway membentuk identitas pengirim. Akses baca dibatasi per pemilik, peserta, room atau peran moderator sesuai operasi. Notifikasi transaksi adalah proyeksi dari outbox. |
| Gateway | Cloudflare Worker, M07 dengan aturan otorisasi M11. | Verifikasi identitas dan peran, batas permintaan, validasi input serta korelasi operasi. Worker tidak menyimpan saldo otoritatif. |
| Distribusi dan update internal | GitHub, M12/M13 dengan persetujuan terpisah. | Tidak ada perubahan distribusi pada H0/H1. Bukti build, checksum, sertifikat dan upgrade terikat SHA. |

## Antarmuka yang diusulkan

Nama API dan entitas di bawah adalah rancangan. Operasi berawalan `/v1` memakai HTTPS, otorisasi Firebase Bearer, batas ukuran payload dan skema yang menolak kolom tak dikenal. Respons memuat `requestId` untuk korelasi. Akses privat memakai `no-store`. Pagination memakai cursor buram dan batas halaman. Error publik menggunakan kode stabil dan pesan aman.

| Operasi | Masukan dan otorisasi | Keluaran dan jaminan |
|---|---|---|
| `GET /v1/me`, `PATCH /v1/me`, `GET /v1/profiles/{publicId}` | Sesi aktif. PATCH hanya preferensi dan profil yang diizinkan, dengan versi untuk konflik tulis. | Profil sendiri atau DTO publik sesuai privasi. Perubahan role, saldo, EXP dan UID ditolak. |
| `GET /v1/wallet`, `GET /v1/ledger`, `GET /v1/operations/{id}` | Pemilik data atau admin yang berwenang untuk tindakan audit. | Snapshot berversi, riwayat privat berhalaman dan status tersimpan untuk retry. Riwayat slot pemain bersifat privat dan mengikuti retensi dalam SPEC. Ledger internal tetap lengkap. |
| `POST /v1/grants`, `POST /v1/returns` | Idempotency-Key wajib. Grant memerlukan admin utama dan reauth. Preview batch membekukan daftar penerima dan jumlah. Return hanya dari dompet pemilik kepada admin. | Satu kuitansi final per penerima. Status batch dapat dilanjutkan. Retry tidak memproses penerima yang sudah selesai. |
| `POST /v1/transfers`, aksi accept/reject/cancel pada transfer | Fresh reauth saat kirim. Pemilik aksi dan tujuan diambil dari sesi dan record. Transfer terkunci sampai ketentuan provider dan kebijakan yang belum final disetujui. | Reservasi nominal dan biaya. Aksi yang bersaing hanya dapat membuat satu terminal state. Status dan kuitansi dapat dipulihkan setelah koneksi putus. |
| `POST /v1/spins`, `POST /v1/match-results` | Idempotency-Key. Spin hanya bet yang diizinkan dan versi paytable yang disetujui. Hasil pertandingan hanya dari verifikator dengan bukti yang terikat room, pemain, giliran dan hasil. | Hasil dan pengaruh saldo/EXP dicatat atomik. Replay mengembalikan hasil asli. Kedua jalur terkunci sampai aturan dan bukti backend diterima. |
| `POST /v1/messages`, `POST /v1/reports`, `POST /v1/suggestions` | UID dari token. Jenis, konteks dan hak peserta diperiksa. Laporan chat mengacu pada ID pesan yang terlihat oleh pelapor. | Satu ID pengiriman, laporan atau saran. Saran menerbitkan kuitansi untuk pengirim dan masuk inbox Appwrite yang terbatas pada staf berizin. Tidak ada daftar pesan privat pengguna lain. Moderasi dan pembatasan laju berlaku di server. |

`401` untuk sesi tidak sah atau harus reauth, `403` untuk peran/objek terlarang, `409` untuk konflik versi/kunci, `422` untuk permintaan yang melanggar aturan, `429` dengan Retry-After saat throttle dan `503` saat layanan wajib tidak tersedia. Saldo tidak ditampilkan sebagai sukses saat respons hilang. Klien membaca status atau mencoba ulang dengan kunci yang sama.

## Pemetaan data dan transaksi

- `profiles` memakai `firebase_uid` unik dan `public_id` unik. Proyeksi profil pemain hanya tersedia setelah login dan memuat public ID, username, avatar/bingkai/title, level, ranking, statistik dan rekor sejauh diizinkan pengaturan privasi. Blokir dan izin objek berlaku juga pada pencarian. Pemilik hanya melihat data privat miliknya. Akses staf memerlukan tujuan dan kewenangan, serta dicatat untuk pembacaan sensitif. UID internal, email, saldo, perangkat, data login dan transaksi tidak masuk DTO publik. Role dan status pembatasan dikelola server dengan audit.
- `wallets` menyimpan saldo tersedia, cadangan dan versi. `operations` mengikat kunci unik pada UID aktor, tipe dan fingerprint payload normal. `ledger_entries` append-only menyimpan akun, referensi, delta, mata unit, versi, waktu server dan saldo sesudah. Gunakan integer presisi penuh di SQL dengan batas aman yang diperiksa. Kirim angka saldo sebagai string desimal saat perlu mempertahankan presisi JSON. Batas saldo sistem yang belum disetujui tetap terbuka. Aturan transfer yang sudah disetujui dipisahkan di bawah.
- Kunci saldo dalam urutan tetap di transaksi SQL. Validasi hak dan kebijakan yang berlaku, cek saldo, tulis jurnal, snapshot, kuitansi dan outbox dalam satu commit. Update/delete ledger tidak tersedia bagi klien. Koreksi menggunakan entri kompensasi berotorisasi. Jumlah tersedia dan cadangan tidak boleh negatif.
- Saldo akun baru nol. Grant, return, transfer, hadiah dan pengeluaran harus memiliki kategori sumber/tujuan yang dapat direkonsiliasi. EXP mempunyai jurnal tersendiri dan kunci hasil unik per pemain. Versi kebijakan dan paytable disimpan pada transaksi terkait. Ketentuan final Gaple, EXP empat pemain dan paytable tidak ditebak.
- Parameter transfer yang sudah disetujui adalah minimum 100M, maksimum nominal kirim 10B dan 10 pengiriman per hari per pengirim, biaya tambahan 5% dibayar pengirim, penerima menerima nominal utuh, reauth saat setiap kirim dan penguncian transfer 15 menit setelah tiga kegagalan. Biaya masuk saldo virtual admin hanya jika diterima. Maksimum 1B per kirim dan pembulatan ke atas masih usulan. Batas penerimaan harian belum ditentukan. Jangan mengaktifkan kebijakan yang belum disetujui atau sebelum gate legal/provider dan keamanan lulus.
- Transfer pending berakhir tepat 72 jam berdasarkan waktu server. Terima hanya sebelum deadline dalam transaksi yang sama dengan settle. Penolakan, pembatalan atau expiry melepaskan penuh cadangan nominal dan biaya satu kali. Biaya dibukukan kepada admin setelah penerimaan. Kuota Asia/Jakarta direset pukul 00.00 WIB tanpa mengubah deadline. Cron expiry yang berfungsi ketika kedua pemain offline masih harus dibuktikan pada Free.
- Outbox menyimpan ID event deterministik, tipe, percobaan, jadwal retry dan status. Appwrite mendeduplikasi dengan ID yang sama. Backoff dibatasi, kegagalan berulang masuk antrean pemeriksaan dan replay memakai event yang sama. Notifikasi gagal tidak membatalkan transaksi sah. Status `SISTEM XMS` hanya dapat dibuat penerbit server.

## Rencana Rp0 dan penerimaan

| Layanan | Yang harus diukur pada paket akun sebenarnya | Status H0 |
|---|---|---|
| Firebase Spark | Koneksi RTDB puncak, transfer bulanan, storage, Auth, jumlah listener aktif dan reconnect per perangkat | UNKNOWN |
| Supabase | SQL calls, rows, storage tabel dan indeks, egress, MAU, waktu idle dan pemulihan proyek | UNKNOWN |
| Appwrite | Reads/writes, storage, egress, realtime, izin dokumen, kuota lintas proyek dan idle pause | UNKNOWN |
| Cloudflare | Request harian, CPU p95/p99, subrequest, invocation cron, freshness expiry dan log | UNKNOWN |
| GitHub | Jenis runner, menit, retensi artefak, kapasitas penyimpanan dan aturan distribusi | UNKNOWN |

Gunakan skenario 50/100/200/300/500 yang membedakan pengguna aktif, koneksi serentak per perangkat dan jumlah akun. Request harian = permintaan interaktif + retry + pekerjaan terjadwal. Tambahkan lonjakan, multi-device dan beban pemulihan. Catat angka dashboard, sumber dan waktu. Batas historis RTDB Spark 100 koneksi dan Worker 100.000 permintaan per hari hanya menjadi asumsi audit. Klaim 200–500 koneksi langsung RTDB tidak dapat diterima dengan asumsi tersebut. Lihat [audit kuota dan sumber provider](../audits/V1-Audit-Hermes-2.md).

Gunakan pagination, backoff, cache read-only versi/TTL, listener terbatas dan event outbox terdeduplikasi. RTDB memakai ambang **50/70/80/95 koneksi** dengan target operasional 80 dan batas publik Spark 100. Ambang kuota umum **50/70/80/90/100%** berlaku pada storage, unduhan, request atau meter lain sesuai provider. Kurangi refresh dan operasi nonkritis sebelum ambang maksimum. Cadangkan kapasitas pemulihan, dan tolak mutasi baru jika keamanan transaksi atau expiry tidak terjamin. Lihat [skenario dan bukti H0](P0-H0-VERIFY-01.md).

## Retensi dan inbox saran

Appwrite menyimpan maksimal 100 pesan chat global, 50 pesan room, serta 100 pesan DM per percakapan dan usia maksimum tujuh hari. Notifikasi pemain maksimal 30. Riwayat reguler 20 per game. Riwayat slot hanya 20 Mega/Super/Jackpot per game bagi pemain. Retensi tampilan tidak memangkas ledger internal dan kuitansi. Room kosong mempunyai batas 15 menit. Rekor, saldo dan EXP dipertahankan selama akun aktif. Outbox pending, refund, ledger, audit dan laporan pengaduan tidak ikut dipangkas oleh aturan feed. Masa simpan inbox saran/laporan dan audit yang belum ditetapkan memerlukan kebijakan akses, privasi dan retensi khusus. Penghapusan data historis memerlukan izin.

Saran masuk lewat kontrak laporan Appwrite dengan tipe saran terpisah. Gateway mengisi pengirim dan waktu server, memeriksa skema, panjang, rate limit dan idempotensi. Pemilik dapat melihat status saran miliknya sesuai izin. Staf hanya melihat record yang diperlukan untuk menangani saran. Sinkronisasi dan retensi tidak boleh membuka isi saran atau data sensitif di feed publik.

| Gate | Bukti penerimaan | Status |
|---|---|---|
| H0 sumber | SHA, ancestry, trigger aman untuk push dokumentasi | PASS statis |
| H0 layanan | Batas publik tercatat. Paket akun, policy, endpoint, akses scoped, kuota dan anggaran aktual belum terbukti | UNKNOWN / BLOCKED |
| H1 kontrak | Rancangan awal ditinjau. Klarifikasi P0-H0-VERIFY-01 siap diperiksa. | WAIT REVIEW |
| H2–H5 | Auth gateway, RLS, SQL, Appwrite dan integrasi sintetis yang tervalidasi | NOT RUN |
| H6–H8 | Rekonsiliasi, rollback, beban, perangkat, keamanan APK dan izin distribusi | NOT RUN |

Lihat [model ancaman](P0-THREAT-MODEL.md) dan [rencana migrasi dan QA](P0-MIGRATION-QA.md).
