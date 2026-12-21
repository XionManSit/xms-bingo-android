# P0 · Model ancaman

Rancangan M11 pada baseline b5efe12. Temuan fondasi berasal dari pemeriksaan statis. Kontrol runtime V1 berstatus NOT RUN.

APK, WebView dan masukan klien tidak tepercaya. Gateway memverifikasi token Firebase dengan pustaka mapan, issuer, audience, expiry, subject dan algoritme yang diizinkan. Gunakan public key resmi dengan cache terbatas. Tolak jika key baru tidak bisa divalidasi. Pisahkan proyek dan kredensial staging dari produksi. Ambil UID dari token dan peran, blokir dan revocation dari sumber server. Mutasi gagal tertutup saat status tidak dapat dipastikan. Untuk operasi admin sensitif, periksa usia auth_time maksimum 300 detik sesuai audit fondasi. Refresh token tidak memperbarui waktu reauth. Ikat konfirmasi ke aktor, target, jenis dan jumlah. Ukur konsistensi pencabutan yang berlomba dengan commit sebelum menyatakan staging lulus.

| Risiko | Kontrol yang dirancang | Bukti penolakan yang dibutuhkan |
|---|---|---|
| Pemalsuan identitas dan akses lintas akun | Otorisasi per objek dan aksi. RLS Supabase aktif dengan default deny dan grant tabel otomatis nonaktif. Firebase Rules membatasi keanggotaan room. Izin Appwrite per record/peserta. | Tolak token salah proyek, signature, issuer atau audience, kedaluwarsa, revoked, peniruan UID dan akses lintas room. |
| Role salah atau reauth basi | Pemain hanya mengelola data yang diizinkan. Moderator menangani konten sesuai lingkup. Admin utama melakukan operasi sensitif dengan reauth dan audit. UI tidak menjadi penentu akses. | Role salah, aksi akun diblokir, target tak sah, reauth basi dan jalur lama yang belum diperbarui ditolak. |
| Manipulasi saldo, hasil atau hak melalui koneksi langsung | Ledger append-only dengan penulis server terbatas. Saldo dan hasil diproses atomik. Backend memvalidasi hasil permainan. Jangan menaruh service-role atau kunci Appwrite dalam APK. | Uji akses read/write langsung terlarang, duplikasi, saldo kurang, tindakan serentak, hasil atau field yang tidak sah. |
| Kebocoran profil dan log | DTO publik minimum. UID internal, email, perangkat, saldo, histori dan token tetap privat. Korelasi dengan ID nonrahasia. Pisahkan role dan kunci layanan, batasi scope, lindungi cadangan dan simpan log minimum sesuai retensi. | Uji filter/pagination/akses lampiran lintas akun. Periksa redaksi dengan marker sintetis. |
| Kuota habis atau gangguan layanan | Retry terbatas, backoff, cache read-only, izin ulang saat perlu, outbox idempoten dan mutasi gagal tertutup. | Putus sebelum/sesudah commit, lag notifikasi, idle pause, lonjakan koneksi dan pemulihan backlog. |
| Perubahan dependensi atau artefak | Lockfile, versi toolchain, provenance, SBOM, review manifest, signature dan malware scan sesuai SPEC. | Verifikasi artefak aktual dan tolak identitas, hash, signing atau manifest yang salah. |

## Empat temuan yang tetap terbuka

| Temuan statis | Jalur fondasi | Syarat penerimaan |
|---|---|---|
| Reauth admin tidak konsisten | functions/session156.js memiliki pemeriksaan freshness. Jalur legacy index.html, functions/index.js dan database.rules.json memakai pemeriksaan berbeda. | Satu policy server untuk tindakan sensitif. Uji freshness, pencabutan peran dan semua entry point lama. |
| Laporan chat global tanpa konteks pesan | xms-social155.js dan xms-135.js memakai dialog keselamatan. Rules laporan lama mengharuskan konteks room. | Laporan global membawa ID pesan yang terlihat. Gateway mengikat pelapor dan mengecek izin. |
| Moderasi dan jeda chat sebagian di klien | xms-139-core.js dan Rules chat memiliki cakupan berbeda. | Server menegakkan moderasi dan rate limit lintas aksi. State batas laju berada di luar record pesan. |
| Inbox saran belum mengikat pengirim secara kuat | Rules inbox lama di database.rules.json. | Identitas dan waktu dari server, skema tertutup, idempotensi, throttle dan izin per record. Jalur saran melalui gateway ke inbox Appwrite. Bacaan pemilik terbatas pada saran sendiri. Staf hanya sesuai cakupan. Retensi saran diaudit terpisah dari feed dan ledger. |

Temuan berasal dari [audit baseline](../../../V1-BASELINE-AUDIT.md) dan laporan koordinasi. Pemeriksaan runtime dan konfigurasi akun belum dilakukan.
