# Handover: V156 Worker AI Catur

Snapshot saat handover pertama disusun: perubahan masih lokal dan belum di-commit/push. Status akhir harus diambil dari HEAD branch `hermes-v156-worker-fix`; Android belum diverifikasi.

## Dasar dan artefak

- Commit dasar: `51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc` (`V156 T06zh · Uji signed untuk revisi handshake Worker`).
- `git fetch` terhadap `origin/v156-ultimate-smart-candidate` menemukan SHA yang sama. Timeout Worker kedua belum diperbaiki pada sumber remote yang diperiksa.
- Worktree Codex/review `hermes-v156-review` tetap berada pada commit dasar dan bersih. Perubahan dibuat di worktree terpisah.
- Patch lengkap (perubahan tracked + test/evidence baru; tidak termasuk dokumen handover ini): `/data/data/com.termux/files/home/xms-hermes-worker-fix.patch`
- SHA-256 patch: `406c53b13ee707634204e3b5c8f83a8e9705361bd107315ba5b654f00ad601d4`
- `git apply --check` terhadap checkout bersih pada commit dasar: lulus. Patch belum diterapkan ke checkout review dan tidak mengubah sumber lokal di sana.

## File dalam patch

Implementasi dan packaging:
- `xms-134.js`
- `xms-extreme155.js`
- `prepare-android.cjs`

Regresi/probe:
- `tools/v156-ai-worker-protocol.cjs` (baru)
- `tools/v156-native-probe.cjs`
- `tools/v156-catalog-ui.cjs`
- `tools/v155-games.cjs` (pemanggil Worker lama diperbarui ke protokol baru)

Bukti dan checkpoint:
- `evidence/v156-worker-fix-termux.txt` (baru)
- `V156-NEXT.md`
- `V156-PROGRESS.md`
- `V156-RELEASE-CHECKLIST.md`
- `V156-RESUME.md`
- `V156-TEST-REPORT.md`
- `V156-TRANSITION.md`

## Ringkasan perubahan

- Satu Worker bertahan untuk satu sesi papan AI, bukan dibuat ulang pada setiap langkah. Worker dihentikan saat papan ditutup/diganti atau sesi dibatalkan.
- Protokol Worker memakai pesan `init/ready/move/result/error`, ID sesi, ID permintaan monoton, serta penolakan request duplikat/usang. Main thread menerima hanya respons untuk sesi dan permintaan aktif.
- Telemetri non-sensitif mencatat create, ready, request, response, error, timeout, pesan basi, dan termination. Startup dan komputasi memiliki watchdog terpisah; anggaran pencarian AI tidak diubah.
- Error Worker membawa pesan terbatas; perubahan tidak menambahkan data akun atau state papan ke log.
- Probe Android sekarang menggunakan protokol produksi, menjalankan sampai empat giliran Catur dalam satu sesi, memeriksa legalitas, timing per respons, dan termination saat papan ditutup.
- Builder memastikan dependency marker ada pada aset bundled dan bootstrap `importScripts` sudah dihapus.

## Pengujian yang benar-benar dijalankan

Lulus di Termux dengan Node `v26.4.0`:
- `node --check` pada tujuh berkas JS/CJS terkait.
- `node tools/v156-ai-worker-protocol.cjs`: Worker sumber dan simulasi bundel masing-masing memberi delapan langkah Catur legal berurutan; handshake, IDs, error, stale/duplicate request dan dependency bundling lulus.
- `node tools/v156-ai-levels.cjs`: 6 permainan papan × 4 level, legalitas dan batas informasi lulus.
- `node tools/v155-extreme.cjs`: legalitas, tactical regression, C4/Gomoku win/block, dan chess perft `20/400/8902` lulus.
- `node tools/v156-ai-duels.cjs`: lima permainan, dua seed, kedua seat; paired Extreme/Normal dan legalitas lulus.
- `git diff --check` lulus.

Belum dijalankan: Chromium/Playwright, `prepare:embedded`, build APK, Android AVD/API 36/WebView, perangkat fisik, signed build, atau upgrade. Termux ini tidak menyediakan Chromium, `adb`, `node_modules`, atau aset `www`. Tidak ada klaim bahwa timeout Android telah teratasi.

## Risiko dan status

- Integrasi main-thread `xms-134.js`, timer nyata, event ordering, pembuatan aset Capacitor, serta perilaku Worker pada Android belum diuji browser/AVD setelah patch.
- Jalur timeout/error/cancel dan stale response telah dikodekan, tetapi failure injection-nya belum diverifikasi pada browser/Android.
- Batas 6 detik untuk startup dan `budget + 1500 ms` untuk request dipertahankan. Ukur pada API 36/WebView sebelum mengubahnya.
- APK signed, upgrade V154/V155 dan soak dari sumber patch belum diuji.
- Worker kini hidup selama sesi papan; pastikan tidak ada Worker yatim setelah close, pergantian board, logout, offline, `pagehide`, atau timeout.
- Workflow `.github/workflows/v156-native-probe.yml` kini mengizinkan `hermes-v156-worker-fix`; branch fix melewati upload artifact agar tidak menambah pemakaian storage. Scope tetap debug-only, `contents: read`, tanpa secrets/Firebase. Workflow signed/upgrade tetap dibatasi ke kandidat.
- Repo terverifikasi public; GitHub menyatakan runner standard `ubuntu-24.04` pada repo publik gratis. REST artifacts menunjukkan 477 artefak repo, 100 pertama non-expired berjumlah sekitar 570 MB. Kuota akun/Packages tidak dapat diverifikasi dari akses publik, jadi branch fix tidak menyimpan artifact; hasil tetap di log run. GitHub menyatakan log workflow tidak dihitung sebagai artifact storage.
- Referensi billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions dan https://docs.github.com/en/actions/concepts/billing-and-usage

## Instruksi pengujian Android untuk Codex

1. Pertahankan checkout Codex yang ada. Buat checkout/worktree Android QA terpisah pada commit dasar `51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc`, lalu periksa `git status` dan `git apply --check /data/data/com.termux/files/home/xms-hermes-worker-fix.patch` sebelum menerapkan patch. Jangan gunakan `reset`, `checkout --`, atau menimpa perubahan lokal. Patch sudah diuji terhadap base bersih yang sama.
2. Pada worktree QA terpisah, gunakan Node 22+, Android SDK/API 36, WebView yang dicatat versinya, dan AVD Google APIs x86_64 dengan SWANGLE. Siapkan dependensi seperti workflow kandidat; `npm run prepare:embedded` menghasilkan `www/`, lalu buat/sinkronkan proyek Capacitor dan bangun APK debug. Semua output build tetap di worktree QA.
3. Isolasi AVD sebelum instalasi dengan prosedur `tools/v155-device-settings.py`; gunakan hanya fixture sintetis, jangan Firebase produksi atau kredensial. Forward WebView debugging ke port `9226` sesuai `.github/workflows/v156-native-probe.yml`, kemudian jalankan `node tools/v156-native-probe.cjs` dari worktree QA.
4. Simpan artefak probe: source SHA, API/WebView, isolation checks, `catur-diagnosis.json`, `worker-transport.json` bila gagal, timing per respons, dan hasil runtime/crash/ANR. Pastikan diagnosis dapat membedakan startup timeout, request timeout, Worker error, dan probe/CDP timeout.
5. Kriteria minimum: empat respons legal berurutan pada satu papan Catur; sesi Worker baru lulus setelah close/reopen berulang; setiap request memiliki pasangan ID yang tepat; tidak ada timeout/error; close membuktikan termination; tidak ada respons basi yang mengubah papan; isolation tetap lulus. Chromium adalah perbandingan, bukan pengganti Android.
6. Jika probe gagal, jangan menaikkan timeout secara membabi buta. Gunakan fase, ID dan timestamp untuk menentukan apakah stall terjadi saat startup, request, respons, atau harness. Jangan menandai gate Android lulus tanpa artefak run nyata.
7. Setelah debug API 36 lulus, jalankan regresi Chromium dan build/upgrade signed hanya sesuai izin serta proses branch kandidat. Jangan membaca atau menyalin secret signing; tidak ada kebutuhan mengubah Firebase.

Dokumen ini adalah handover saja; file ini tidak disertakan dalam patch agar Codex dapat menerapkan patch secara terpisah dan mempertahankan handover ini sebagai catatan lokal.