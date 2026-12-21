# BACA DAHULU — V1 Direct Upgrade, audit lengkap 21 Desember 2026 WIB
STATUS: 6/6 audit pengganti ditangani; GO BERSYARAT untuk fondasi pengembangan, NO-GO untuk distribusi/produksi. BUKAN IZIN AKTIVASI CODEX. Semua audit dilakukan oleh ChatGPT, bukan konfirmasi penyelesaian WIP oleh agen eksternal. V156 tidak perlu dirilis.

Kandidat fondasi diusulkan:
Repository: XionManSit/xms-bingo-android
Branch sumber: hermes-v156-worker-fix
SHA: 78124d020854498b6a82b1564aa40fae8f58fe56
Branch tujuan (belum dibuat): v1-ultimate-arena-candidate

Baca berurutan:
1. audits/V1-Audit-ChatGPT-2.md (keputusan akhir, gate dan log SHA).
2. audits/V1-Audit-ChatGPT-1.md (konsolidasi M01–M13, dependency dan ownership).
3. Empat laporan audit domain di audits/.
4. MASTER-PROMPT-V1.md, FINAL-SCOPE-LOCK.md, MATRIKS-KONSOLIDASI.md dan dokumen pendamping. Semua 12 dokumen ZIP asli dipertahankan byte-for-byte; AUDIT-AWAL-V156.md adalah bukti HISTORIS, statusnya digantikan laporan terbaru dalam audits/. Ini pembaruan bukti audit saja, tidak mengubah scope.
5. SHA256SUMS.txt untuk verifikasi integritas konten.

Pra-aktivasi: owner wajib menyetujui SHA dan CODEX-1 secara eksplisit; konfirmasi checkpoint WIP dan writer/otomasi lama, HEAD belum berubah, branch tujuan belum ada/beda, seluruh workflow aman/tidak deploy. Hentikan bila konflik. Jangan menimpa branch/menurunkan versionCode/merotasi signing/menyentuh data produksi.
Setelah izin: Codex 1 satu-satunya penerima ZIP dan integrator. Sesuai MASTER, buat kandidat dari SHA yang disetujui, simpan master utuh sebagai V1-SPEC.md, docs pendamping dan audit di docs/v1/, V1-BASELINE-AUDIT.md beserta ringkasan dan bukti, AGENTS.md serta checkpoint/ownership. Jangan commit ZIP asli, rahasia, atau data produksi. Mulai P0, jangan klaim release-ready. Agen lain membaca SPEC dari SHA GitHub setelah inisialisasi terverifikasi dan mandat diberikan. CODEX-2 tetap tidak aktif sampai izin terpisah.
Tidak ada build APK V1 di ZIP ini: ini paket master rancangan, prosedur, dan bukti audit, bukan source proyek lengkap atau APK. Tidak ada perubahan GitHub, aktivasi, deploy, rilis, billing, atau data.
