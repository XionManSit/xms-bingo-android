# V155 Gold Master
R01–02 audit awal selesai. Basis terverifikasi 62de4bedf42f2a585fd48f48ff06735ce8f1ecfd (jeda dokumentasi setelah ad5304299c7383f9321a7b3a34ed38c53e012edc). SHA checkpoint dokumen ini dapat diperoleh dengan git log -1 -- V155-RESUME.md. Perubahan di AGENTS.md dan V155-*.md. R03–05 parsial. Tahap 10 ditahan.

Jalankan git status -sb, git log -3, git merge-base --is-ancestor ad53042 HEAD. Baca AGENTS dan enam dokumen rujukannya. Node >=22, npm install --no-package-lock, node tools/v153-game-smoke.cjs (lulus mesin saja), npm run prepare:embedded, npm run android:add (sekali), npm run android:sync, npm run android:configure. Android SDK dan adb belum tersedia di lingkungan awal. Tes revisi, emulator, upgrade, perangkat nyata dan soak tertunda. Lihat V155-NEXT.md.

## R03–05 · sesi dan kemasan awal
Commit GitHub sebelumnya 7e9b6d65c0bc5739d6daad2d670188fcec647b4f. Modifikasi halaman shell/iframe, menu, AI, sw.js, web-files, xms-online155.js, tools/v155-online.cjs. npm run prepare:embedded lalu XMS_CHROMIUM_PATH=/usr/bin/chromium node tools/v155-online.cjs /tmp/qa (Playwright dibutuhkan). Lihat TEST-REPORT. Lanjutkan R06, backend R08–10 dan R07. Auth nyata, pemulihan room dan migrasi tes UI historis masih terbuka. Workflow gameplay lama memerlukan offline.html, jangan jadikan hasil lama bukti revisi.

## V155 R06: pencarian AI Extreme untuk tiga papan terbuka
SHA sebelumnya faa16725512a58e62ef0f7a326e5a27455efb7f8. R06 parsial. Worker lokal dengan iterative deepening, alpha-beta, pengurutan langkah dan tabel transposisi untuk Catur, Reversi dan Sambung Kotak. Papan lain tetap memakai mesin lama.
Berkas xms-134.js xms-extreme155.js tools/v155-extreme.cjs tools/v155-online.cjs web-files.json sw.js. node tools/v155-extreme.cjs lulus langkah legal, skakmat satu langkah dan pembatasan domain. Satu simulasi vs hard per judul menang 3/3, maksimum teramati 87 ms dengan anggaran 80 ms. Sampel kecil, belum membuktikan kekuatan. Chromium online lulus termasuk respons worker Reversi.
Berikutnya Uji lebih banyak posisi dan perangkat. Kerjakan backend sebelum UI slot agar saldo selalu resmi.

## V155 R08–10: transaksi resmi slot terisolasi dan rekonsiliasi ID
SHA sebelumnya 331ef299526940935969897c4cd932f18d0497fd. R08–10 implementasi server sebelum R07. Functions dan Firestore hanya kandidat. Putaran acak di server, jurnal atomik, pagar pembatalan untuk respons lambat, kontrol UID dan batas nominal.
Berkas functions/index.js functions/slots.js functions/package.json functions/package-lock.json firebase.json firestore.rules tools/v155-slots.cjs tools/v155-soak.cjs .gitignore package.json V155-AUDIT.md. Firestore emulator tools/v155-slots.cjs lulus transaksi sintetis, race dan penolakan langsung. RTDB tools/v155-emulator.cjs lulus 17 izin dan 32 penolakan serta race setelah menyatukan SDK dan menghindari proxy untuk localhost. Perintah di AUDIT.
Berikutnya Sambung UI, uji autentikasi HTTP, biaya, isolasi dan pemulihan.
