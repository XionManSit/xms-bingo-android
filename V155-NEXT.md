# V155 · M17 · R20 Ekspor dan pemulihan tiga emulator

Lanjutkan pengujian AI berdasarkan informasi yang terlihat, Auth UI dan aktualisasi APK. Pantau soak satu jam.

Lihat V155-RELEASE-CHECKLIST.md untuk seluruh gerbang terbuka dan V155-RESUME.md untuk riwayat. Hanya branch kandidat. Tanpa perubahan produksi, publikasi atau merge main.

## Tambahan R22 setelah M17 (389e265)

Pembersihan node Web Audio, stereo panner, guard efek nonaktif, reset RAF dan guard sampel tanpa interval di xms-arcade-fx155.js. Perubahan belum diuji runtime. Jalankan pemeriksaan sintaks, regresi audio/mute, efek lima slot, pengukuran frame Android dan build signed sebelum menandai R22 lulus. Jangan mengulang pekerjaan M17 atau menganggap perubahan ini sebagai bukti FPS membaik.
