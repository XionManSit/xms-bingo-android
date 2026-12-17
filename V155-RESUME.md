# V155 Gold Master
R01–02 audit awal selesai. Basis terverifikasi 62de4bedf42f2a585fd48f48ff06735ce8f1ecfd (jeda dokumentasi setelah ad5304299c7383f9321a7b3a34ed38c53e012edc). SHA checkpoint dokumen ini dapat diperoleh dengan git log -1 -- V155-RESUME.md. Perubahan di AGENTS.md dan V155-*.md. R03–05 parsial. Tahap 10 ditahan.

Jalankan git status -sb, git log -3, git merge-base --is-ancestor ad53042 HEAD. Baca AGENTS dan enam dokumen rujukannya. Node >=22, npm install --no-package-lock, node tools/v153-game-smoke.cjs (lulus mesin saja), npm run prepare:embedded, npm run android:add (sekali), npm run android:sync, npm run android:configure. Android SDK dan adb belum tersedia di lingkungan awal. Tes revisi, emulator, upgrade, perangkat nyata dan soak tertunda. Lihat V155-NEXT.md.

## R03–05 · sesi dan kemasan awal
Commit GitHub sebelumnya 7e9b6d65c0bc5739d6daad2d670188fcec647b4f. Modifikasi halaman shell/iframe, menu, AI, sw.js, web-files, xms-online155.js, tools/v155-online.cjs. npm run prepare:embedded lalu XMS_CHROMIUM_PATH=/usr/bin/chromium node tools/v155-online.cjs /tmp/qa (Playwright dibutuhkan). Lihat TEST-REPORT. Lanjutkan R06, backend R08–10 dan R07. Auth nyata, pemulihan room dan migrasi tes UI historis masih terbuka. Workflow gameplay lama memerlukan offline.html, jangan jadikan hasil lama bukti revisi.
