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

## Uji Android API 36 yang dijalankan

Workflow run [50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231), commit sumber `de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4`, lulus pada AVD API 36 / WebView 133.0.6943.137. Debug APK tanpa release credentials berhasil dibangun; Worker asset HTTP 200, bundled=true, imports=false; synthetic session dan isolasi emulator lulus.

Probe 61 detik membuka 17 papan dan menguji 12 langkah Catur legal dalam tiga sesi (empat berturut-turut per sesi), dengan respons 219–602 ms tanpa timeout. Termination, orientasi, isolasi akhir, dan runtime gate lulus; 0 exception, 0 crash/ANR. rAF p95 933.4 ms/max 3050.1 ms bukan ukuran FPS compositor. Artifact upload dilewati; log run adalah sumber detail, tidak ada artifact run. Bukti ringkas lokal: `evidence/v156-worker-android-50604160231.txt`.

## Risiko dan status

- Jalur produksi main-thread, handshake Worker, beberapa permintaan berurutan, teardown dan runtime gate diuji satu kali pada AVD API 36/WebView 133; failure injection (startup timeout, request timeout, malformed/late message) dan pengulangan lintas run belum diuji.
- Batas 6 detik untuk startup dan `budget + 1500 ms` untuk request dipertahankan. Respons maksimum run ini 602 ms; ukur ulang pada perangkat fisik sebelum mengubahnya.
- rAF p95/max yang tinggi tidak membuktikan FPS compositor; soak panjang, termal/baterai, serta uji perangkat fisik belum ada.
- APK signed, upgrade V154/V155, Firebase data migration dan soak dari sumber patch belum diuji.
- Workflow native probe berjalan tanpa artifact upload pada branch fix; pastikan log run disimpan/ditautkan. Workflow signed/upgrade tetap candidate-only.
- Repo terverifikasi public; GitHub menyatakan runner standard `ubuntu-24.04` pada repo publik gratis. REST artifacts menunjukkan 477 artefak repo, 100 pertama non-expired berjumlah sekitar 570 MB. Kuota akun/Packages tidak dapat diverifikasi dari akses publik, jadi branch fix tidak menyimpan artifact; hasil tetap di log run. GitHub menyatakan log workflow tidak dihitung sebagai artifact storage.
- Referensi billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions dan https://docs.github.com/en/actions/concepts/billing-and-usage

## Instruksi pengujian Android untuk Codex

1. Pertahankan checkout Codex yang ada. Buat checkout/worktree Android QA terpisah pada commit dasar `51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc`, lalu periksa `git status` dan `git apply --check /data/data/com.termux/files/home/xms-hermes-worker-fix.patch` sebelum menerapkan patch. Jangan gunakan `reset`, `checkout --`, atau menimpa perubahan lokal. Patch sudah diuji terhadap base bersih yang sama.
2. Pada worktree QA terpisah, gunakan Node 22+, Android SDK/API 36, WebView yang dicatat versinya, dan AVD Google APIs x86_64 dengan SWANGLE. Siapkan dependensi seperti workflow kandidat; `npm run prepare:embedded` menghasilkan `www/`, lalu buat/sinkronkan proyek Capacitor dan bangun APK debug. Semua output build tetap di worktree QA.
3. Isolasi AVD sebelum instalasi dengan prosedur `tools/v155-device-settings.py`; gunakan hanya fixture sintetis, jangan Firebase produksi atau kredensial. Forward WebView debugging ke port `9226` sesuai `.github/workflows/v156-native-probe.yml`, kemudian jalankan `node tools/v156-native-probe.cjs` dari worktree QA.
4. Untuk workflow branch fix, artifact upload sengaja dilewati agar tidak menambah storage. Simpan URL run dan salin log Actions yang memuat `native-evidence/probe.txt`, `catur-diagnosis.json` saat gagal, timing respons dan runtime gate; pada run manual terisolasi, simpan `native-evidence/` secara lokal. Pastikan diagnosis membedakan startup timeout, request timeout, Worker error, dan probe/CDP timeout.
5. Kriteria minimum: empat respons legal berurutan pada satu papan Catur; sesi Worker baru lulus setelah close/reopen berulang; setiap request memiliki pasangan ID yang tepat; tidak ada timeout/error; close membuktikan termination; tidak ada respons basi yang mengubah papan; isolation tetap lulus. Chromium adalah perbandingan, bukan pengganti Android.
6. Jika probe gagal, jangan menaikkan timeout secara membabi buta. Gunakan fase, ID dan timestamp untuk menentukan apakah stall terjadi saat startup, request, respons, atau harness. Jangan menandai gate Android lulus tanpa log run yang menunjukkan bukti hasil nyata.
7. Setelah debug API 36 lulus, jalankan regresi Chromium dan build/upgrade signed hanya sesuai izin serta proses branch kandidat. Jangan membaca atau menyalin secret signing; tidak ada kebutuhan mengubah Firebase.

Dokumen ini adalah handover saja; file ini tidak disertakan dalam patch agar Codex dapat menerapkan patch secara terpisah dan mempertahankan handover ini sebagai catatan lokal.