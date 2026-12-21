# V1 Direct Upgrade — Audit pengganti Gemini 1
Tanggal: 21 Desember 2026 WIB. Repo XionManSit/xms-bingo-android.
Branch: v156-ultimate-smart-candidate.
SHA audit: 51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc.
Status: audit engine/AI baca-only selesai untuk lingkup ini; kesiapan fondasi keseluruhan PARSIAL. Bukan persetujuan rilis atau aktivasi Codex.

## Bukti langsung GitHub
- [Commit](https://github.com/XionManSit/xms-bingo-android/commit/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc).
- [Run 50469235176](https://github.com/XionManSit/xms-bingo-android/actions/runs/50469235176): metadata jobs dan langkah menunjukkan success untuk chromium-soak (30 menit) dan android (build signed, verifikasi/seal APK, upgrade offline dari V154). Tidak membuktikan gameplay AI Android, upgrade signed V155, HP fisik atau backend produksi.
- [Enam papan](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/evidence/v156-board-rooms.txt): hasil akhir pada dua pemain Chromium terautentikasi, Ular Tangga 223 gerakan, Ludo 325, Gaple 17, Perang Kapal 70, Sambung Kotak 24, Catur 4. Ini bukti historis yang tersimpan, bukan tes ulang pada sesi ini.
- [Bingo polling](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/evidence/v156-bingo-rooms.txt) dan [SSE](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/evidence/v156-bingo-sse.txt): dua game Bingo menyelesaikan alur reconnect sintetis di Auth/RTDB emulator.
- [Handshake Chromium](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/evidence/v156-ready-worker-chromium.txt), sumber lebih lama 5b75bfe978289a6dc2cd89e34a9caf95a5bc80b5: 355 pembukaan papan, 60 balasan Catur, nol uncaught error dalam 60 detik. Tidak mengklaim seluruh enam game diuji langkahnya dalam soak (hanya Catur melakukan langkah).
- [Bukti Android](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/evidence/v156-native-orientation.txt): run 50467885744 importScripts gagal pada cold start; bundle tunggal memperbaiki pemuatan awal pada run 50468450201, tetapi Worker Catur baru timeout pada sesi kedua; sampel 60 detik Android belum tuntas. Revisi handshake terbaru belum punya bukti gameplay Android di file tersebut.
- [Release checklist](https://github.com/XionManSit/xms-bingo-android/blob/51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc/V156-RELEASE-CHECKLIST.md): seluruh gate terbuka yang relevan harus dibawa ke V1.

## Pemeriksaan kode dan uji lokal
File diambil langsung pada SHA persis tersebut. Node v24.24.0; tanpa install dependency, tanpa koneksi produksi.
- node --check: xms-game132.js, xms-bot135.js, xms-extreme155.js, functions/catalog156.js: 4/4 lulus.
- Kontrak katalog: 13 item (2 Bingo + 6 papan + 5 slot), Bingo tidak mengizinkan AI di semua tingkat: lulus.
- Smoke lokal 15/15: lima engine (Ludo, Gaple, Kapal, Kotak, Catur) x easy/normal/hard. Inisialisasi dua pemain, buat opsi legal dan observasi, AI pilih langkah awal, engine menerima langkah. Tidak membuktikan satu pertandingan lengkap, kekuatan AI, fairness jangka panjang atau semua keadaan.
- Smoke 3/3: Ular Tangga dua pemain, roll awal untuk easy/normal/hard. Tidak membuktikan tingkat kesulitan berbeda atau mode 4 pemain.
- Ludo/Gaple: inisialisasi struktur 4 pemain lulus, bukan alur 1 manusia + 3 AI.
- 18/18 smoke langkah awal tersebut bukan 27/27 kombinasi V1.

## Matriks keputusan
| Komponen | Rekomendasi | Dasar dan batas |
|---|---|---|
| Bingo 75 + Multiplayer (bingo75.html, multi.html) | REUSE bersyarat | Bukti reconnect dan terminal sintetis; uji ulang end-to-end V1, tanpa AI. |
| xms-game132.js | REUSE bersyarat | Engine state transition, validasi giliran dan catur; empat board lain memiliki langkah legal smoke. Uji aturan lengkap, Gaple dua pemain, VAR 4 pemain dan EXP. |
| xms-bot135.js | FIX-IN-V1 | Ular posisi [1,1], giliran dua indeks; visibleState Gaple memakai hands[1-p]. Perlu struktur multi-agent per pemain dan observasi lawan aman, jangan bocorkan tangan. |
| xms-134.js | FIX-IN-V1 | startBot baris 126–146 memakai ['Kamu','Bot']; aiMove baris 149–181 membuat Worker per langkah, handshake ready, timeout startup 6 detik, timeout search budget+1500, terminate; kegagalan meminta restart. Uji recovery, lifecycle dan 4-player, jangan membuat auto-move yang mengubah hasil saat timeout. |
| xms-extreme155.js | FIX-IN-V1 | decide baris 230–253 mendukung 4 tingkat. V1 3 tingkat; pertahankan evaluasi legal dan observasi terbatas. |
| functions/catalog156.js dan katalog client | REUSE + FIX-IN-V1 | 13 ID sesuai V1; client/server sinkronisasi kontrak, hapus akses Extreme dari scope V1 (tanpa hapus data historis). |
| prepare-android.cjs | REUSE bersyarat | Bundle engine dan bot satu Worker; Node syntax dan CI signed lulus. Butuh verifikasi gameplay Android aktual. |
| tools/v156-native-probe.cjs dan alat soak | REUSE + FIX-IN-V1 | Bukti terkumpul; sesuaikan coverage 27 kombinasi, HP fisik wajib; jangan mengandalkan probe emulator. |
| Mode Extreme dan game historis di luar 13 game | RETIRE dari UI/API V1 | Simpan riwayat/kompatibilitas migrasi, jangan hapus data. |
| Alur AI dua pemain untuk Ular, Ludo, Gaple | REPLACE hanya orkestrasi jika diperlukan | Engine dasar dipakai, perbaiki alur giliran empat peserta dan observasi independen. |
| APK AI Android, backend trusted Rp0, upgrade V155/fisik | BLOCKED untuk klaim PASS/rilis | Belum ada bukti final; implementasi independen boleh berlanjut setelah persetujuan fondasi. |

## Tugas V1 yang dibawa
P0: validasi multiplayer/trusted server, keamanan EXP, legal action, data/identity, recovery setelah reconnect, tidak bocor state privat; uji aturan Gaple dua pemain dan EXP empat pemain.
P1: definisi konfigurasi 27 kombinasi (Ular/Ludo/Gaple 2 atau 4 peserta x 3 tingkat; Kapal/Kotak/Catur 2 peserta x 3 tingkat), 13 katalog, 3 level AI; pengujian kelengkapan pertandingan dan semua kombinasi pada V1; cold start/timeout Worker Android, rotasi, reconnect, soak, RAM, FPS, baterai/suhu dan HP fisik.
P2: UI dan aksesibilitas integrasi serta laporan bukti; game di luar scope dinonaktifkan tanpa menghapus historis.

## Batas dan handoff
Rekomendasi SHA di atas sebagai kandidat fondasi audit, belum disetujui. Tidak ada perubahan GitHub, branch baru, deployment, rilis, atau aktivasi CODEX-1/2. Belum ditinjau WIP/branch agen lain atau source seluruh backend/UI; hasil audit lain wajib sebelum persetujuan. Uji native/HP fisik tidak dijalankan sendiri; bukti CI dibaca, artefak signed privat tidak diunduh. Tidak ada persentase keseluruhan V1.
