# Bukti durasi V155

## Cara menilai

- Gunakan satu rekaman kontinu per sesi. Catat versi aset, alat, waktu nyata dan beban lain. Jangan menjumlahkan sesi terputus.
- Angka Chromium menggambarkan waktu antar-callback pada aset dalam memori. Firmware, WebView, GPU dan perangkat fisik memerlukan sampel lain. Statistik p95 per siklus tidak sama dengan p95 semua frame. Heap browser mencakup alat uji, simulasi dan riwayat.
- Untuk Android, gunakan lapisan aplikasi di SurfaceFlinger. Laporkan sampel yang tidak tersedia. Angka CPU dari dumpsys adalah persentase proses bila tersedia. PSS aplikasi tidak mencakup semua proses pembantu WebView. Tidak ada proyeksi masa pakai baterai dari AVD.
- Berkas ringkasan tidak menggantikan pemeriksaan exit code, stderr, log runtime, hash ZIP dan commit. Kegagalan atau durasi tidak lengkap tetap terbuka.

## M43 · lokasi dan cara melanjutkan

| Sumber | Sasaran | Acuan |
|---|---|---|
| Node | 24 jam jika sumber daya tersedia | cpu1440.jsonl pada M33, mesin sama dengan sampel 3 jam sebelumnya |
| Chromium | 3 jam | web180.jsonl dari aset M33, sebelum perubahan reel dan minimum versi |
| Chromium | 60 menit | web60-final.jsonl dari aset embedded M36, hash cocok dengan aset signed M39 |
| Android | 3 jam | [Run 50237577989](https://github.com/XionManSit/xms-bingo-android/actions/runs/50237577989), commit 448d5f59fb95c39af6ba51590b533b6ea72063f6, laporan soak.txt dan soak-runtime.txt |

Sesi lokal disimpan di /workspace/qa/m34 selama lingkungan aktif. Periksa rekaman terakhir dan berkas .err terkait sebelum menjalankan ulang. Path ini tidak tersimpan bersama Git. Jangan memublikasikan isi direktori temporer. Pastikan branch dan HEAD masih benar. Gunakan `node tools/v155-soak-report.cjs --test` lalu `node tools/v155-soak-report.cjs web 60 <berkas>`, `web 180`, `node 1440` atau `android 180` sesuai sumber. Untuk Android periksa hasil workflow termasuk laporan runtime dan ambil artifact V155-android-soak-evidence. Penanda uji durasi terpisah dari suite orientasi reguler. Tidak ada pengiriman ke Firebase atau akses produksi.

Untuk pengujian baru siapkan `npm run prepare:embedded`. Gunakan `node tools/v155-browser-soak.cjs 60` dengan Chromium Playwright dan `node tools/v155-soak.cjs 180` untuk beban mesin Node. Parameter adalah menit. Aset browser diambil sekali saat mulai. Hindari mengubah berkas selama persiapan. Simpan stdout JSONL terpisah dari stderr. Jangan gunakan uji peramban sebagai bukti operasi ledger atau transisi akun nyata.

## M44 · putusnya sesi peramban lokal

Kedua proses Chromium berhenti saat lingkungan alat berganti. Penyebab akhir belum terkonfirmasi. [Aset M33](evidence/v155-m44-interrupted-web180.jsonl) mencapai 3.612 detik dan 3.650 putaran. [Aset M36](evidence/v155-m44-interrupted-web60-final.jsonl) mencapai 2.252 detik dan 2.300 putaran. Keduanya tanpa penanda selesai, tidak boleh disatukan. Pertahankan sampel sebagai bukti parsial. Jangan jalankan lagi aset M33 untuk mengejar batas waktu.

Workflow GitHub khusus peramban sekarang menggunakan satu sesi 180 menit pada aset M36 yang diverifikasi melalui 112 hash dari APK upgrade M39. Batas 30 dan 60 menit dibaca dari rekaman yang sama. Aplikasi hanya mengakses fixture lokal. Tidak ada signing, akun asli atau publikasi. Pengukuran Android dan beban CPU berjalan mandiri.
