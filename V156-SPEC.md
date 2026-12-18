# MASTER PROMPT V156 — SINGLE CODEX SUPER FAST TRACK
## Ultimate Smart Gaming & Exclusive Bonus Edition
Repositori: XionManSit/xms-bingo-android. Kerjakan sebagai satu agen, satu percakapan dan satu branch kandidat `v156-ultimate-smart-candidate`. Instruksi ini menggantikan pembagian dua Codex sebelumnya. Tujuan: implementasi nyata sampai kandidat Gold Master terverifikasi, bukan sekadar laporan.

## Prioritas instruksi terbaru

Keputusan pemilik terbaru. Google Apps Script, Google Sheets dan jadwal backup Google dikeluarkan dari cakupan aktif V156. Firebase tetap menjadi sumber data resmi. Pertahankan cadangan lokal terenkripsi dan uji pemulihan terisolasi. Keputusan ini tidak menghapus proyek Google maupun data yang sudah tersimpan.
Instruksi ini menggantikan backlog fitur V155 yang tertunda, bukan menghapus perbaikan keamanan, stabilitas, atau bukti valid. Tidak perlu rilis V155. Prioritaskan blocker rilis, gabungkan perubahan terkait, gunakan CI incremental dan jangan menambah fitur di luar SPEC. Jangan mengorbankan gate keamanan untuk mengejar waktu.

## Protokol kerja dan transisi
- Baca HEAD aktual V155 `v155-ultimate-luxury-candidate`, status git, CI, SPEC, PROGRESS, RESUME, NEXT dan bukti pengujian. Jangan mengasumsikan M44 masih terbaru. Pastikan agen lain dan automasi tidak menulis ke basis yang akan dibekukan; bila tidak dapat memastikan, laporkan sebelum transisi. Jangan membatalkan CI berjalan.
- Simpan checkpoint aman, SHA, source, bukti uji dan referensi APK V155. Jangan hapus branch V155. Buat branch kandidat V156 dari basis terverifikasi; jika sudah ada, lanjutkan HEAD-nya tanpa reset atau force push. Tidak perlu publikasi V155.
- Jangan ubah main, Firebase produksi, data pemain, signing secrets, atau rilis publik. Jangan memakai layanan berbayar. Target Rp0 harus diverifikasi, bukan diasumsikan. Gunakan lingkungan pengujian terisolasi. Jangan hapus riwayat game lama.
- Kerjakan tahap berikut berurutan dalam branch yang sama. Tetapkan kontrak schema/API sebelum implementasi. Gabungkan perubahan terkait, hindari duplikasi fitur. Jalankan tes relevan, perbaiki kegagalan dan uji ulang. Jangan mengulang audit valid jika basis bukti masih berlaku. Jangan mengklaim tes yang tidak dijalankan.
- Setelah setiap tahap atau sebelum limit: commit perubahan aman, catat SHA, file berubah, tes dan hasil, blocker, langkah berikutnya. Perbarui V156-PROGRESS.md, V156-RESUME.md, V156-NEXT.md, V156-TEST-REPORT.md, V156-RELEASE-CHECKLIST.md dan V156-TRANSITION.md. Simpan spesifikasi ini sebagai V156-SPEC.md. Push hanya branch kandidat bila akses tersedia. Jangan commit rahasia.
- Saat sesi dilanjutkan, baca checkpoint dan diff terbaru; lanjut tugas pertama yang belum selesai. Jangan mulai ulang. Lanjut otomatis dalam sesi sejauh izin dan kuota memungkinkan; jangan mengklaim bekerja saat sesi berhenti. Jika blocker membutuhkan akses, keputusan produk atau HP fisik, catat dan lanjut pekerjaan independen yang aman.

## Tahapan pelaksanaan
0. Freeze dan audit basis: inventaris fitur, migrasi non-destruktif, pemetaan 150 poin ke implementasi dan bukti, daftar blocker V155 yang masih relevan (FPS, trusted backend, Spark, perangkat fisik, upgrade, distribusi).
1. Core: Firebase Auth, Rules, UID, sesi, kontrak API, ledger koin/EXP, validasi tepercaya, backup lokal terenkripsi, recovery dan tes negatif lintas UID/duplikasi. Kunci fitur sensitif bila validasi tepercaya gratis tidak tersedia.
2. Admin: lima menu, pencarian username, bulk coin preview/konfirmasi, audit, hak akses, monitoring, update manager dan rollback. Uji setiap tombol dan otorisasi.
3. Game: katalog 13, enam AI lokal empat tingkat, dua Bingo manusia saja, migrasi aman, multiplayer, room unik, resume, matchmaking dan EXP tervalidasi. Uji aturan dan penyelesaian pertandingan setiap game.
4. Slot: lima simulasi virtual nonredeemable, aset dan bonus unik, paytable dan odds transparan. Finalisasi parameter yang belum disepakati dengan usulan terdokumentasi; jangan mengaktifkan ekonomi resmi tanpa validasi tepercaya. Uji distribusi dan idempotensi.
5. UI: dua tema, kontras, beranda, profil, admin, navigasi kartu bawah, logo asli, indikator online hijau atas tengah, grafis lokal, audio, reduced motion, respons sentuhan, aksesibilitas dan performa.
6. Integrasi: audit seluruh 150 poin, regresi terpengaruh, keamanan, backup/restore, recovery, kuota, soak, build APK kandidat privat bila diizinkan, verifikasi SHA256, sertifikat, upgrade dan data utuh. Jangan gunakan emulator Android sebagai pengganti uji HP fisik; utamakan uji HP fisik sesuai preferensi pemilik. Tahan rilis sampai gate lulus dan pemilik menyetujui.

## Pelaporan
Gunakan hijau = lulus dengan bukti, kuning = parsial/belum diuji, merah = gagal, terkunci = menunggu prasyarat. Laporkan SHA, link CI/artefak jika tersedia, hasil nyata dan langkah berikutnya. Jangan memberi persentase tanpa dasar terukur. Tidak ada publikasi resmi tanpa persetujuan eksplisit.

---
# V156 — Master SPEC
Rekonstruksi rancangan 150 poin dari catatan percakapan; bukan salinan dokumen GitHub. Ketentuan terbaru mengalahkan ketentuan lama. Implementasi belum dimulai.

## Database
1. Firebase sebagai sumber data resmi
2. Cadangan lokal terenkripsi
3. Integrasi Apps Script dikeluarkan dari cakupan
4. Jadwal backup Google dikeluarkan dari cakupan
5. Backup manual
6. Smart restore
7. Smart sync
8. Database Control Center
9. Integrity check
10. Anti-duplicate

## Admin
11. Dashboard statistik
12. Cari username
13. Profil pemain
14. Saldo
15. Riwayat aktivitas
16. Akun bermasalah
17. Pemulihan terkendali
18. Audit admin
19. Hak akses admin
20. Laporan otomatis

## Koin
21. Log transaksi
22. Cek saldo
23. Riwayat pemberian
24. Riwayat pengembalian admin
25. Deteksi duplikasi
26. Aktivitas mencurigakan
27. Anti manipulasi
28. Rekonsiliasi
29. Laporan transaksi
30. Pemulihan transaksi gagal

## Slot
31. Zeus Divine Multiplier
32. Aztec Ancient Transformation
33. Kipas Royal Wild
34. Naga Dragon Wild
35. Phoenix Rebirth Symbol

## Visual slot
36. Background Scatter unik
37. Wild unik
38. Scatter unik
39. Simbol biasa unik
40. Simbol premium unik
41. Animasi khusus
42. Big Win unik
43. Mega Win unik
44. Super Win unik
45. Suara kemenangan unik
46. Musik bonus
47. Transisi bonus sinematik
48. Aset lokal APK
49. Animasi 2.5D
50. Optimasi grafis

## Update
51. Admin Update Manager
52. Mini update bila memungkinkan
53. Update wajib atau opsional
54. Penjadwalan
55. Changelog
56. Maintenance
57. Rollback
58. Private beta manager
59. Cek kompatibilitas
60. Perubahan native memerlukan APK

## Keamanan dan performa
61. Audit Firebase
62. Keamanan akses cadangan lokal
63. Rate limiting
64. Smart cache
65. Monitor kuota
66. Smart retry
67. Emergency read-only
68. Privasi
69. Pembersihan data sementara
70. Diagnostik
71. Optimasi RAM
72. Optimasi baterai
73. Optimasi data
74. Regresi otomatis
75. Kompatibilitas Android

## Operasional
76. Live server monitor
77. Emergency control
78. Maintenance per game
79. Smart error report
80. Admin timeline
81. Bulk player management
82. Notification center
83. Game resume
84. Favorit
85. Recent games
86. Smart lobby
87. Statistik pribadi
88. Indikator koneksi
89. Grafis adaptif
90. Ensiklopedia simbol
91. Lingkungan bonus eksklusif
92. Animasi khusus bonus
93. Aturan dan paytable
94. Riwayat hasil transparan
95. Intensitas animasi dan suara
96. Self diagnostics
97. Asset repair
98. Cache manager
99. Release gate otomatis
100. Checkpoint pengembangan

## Premium
101. Admin command center
102. Monitor aktivitas pemain
103. Preview bulk coin
104. Persetujuan transaksi
105. Keamanan sesi admin
106. Remote feature control
107. Emergency account lock
108. Admin quick action
109. Desain reel eksklusif
110. Dynamic lighting
111. Cinematic bonus entrance
112. Animasi simbol premium
113. Bonus HUD eksklusif
114. Lingkungan dinamis
115. Premium sound engine
116. Reduced motion
117. Panduan interaktif
118. Smart game controls
119. Match recovery
120. Aksesibilitas
121. Riwayat pertandingan detail
122. Room cleanup
123. Player safety center
124. Smart Firebase listener
125. Duplicate request guard
126. Kompresi aset
127. Incremental testing
128. Bug regression
129. Codex quota saver
130. Release recovery checkpoint

## Final
131. Storage monitor
132. Integritas aset
133. Kompatibilitas update
134. Safe recovery
135. Riwayat konfigurasi
136. Respons sentuhan
137. Layout adaptif
138. Kontrol audio independen
139. Menu organizer
140. Sinkronisasi pengaturan
141. Deteksi login mencurigakan
142. Active session manager
143. Enkripsi backup
144. Matriks izin admin
145. Perlindungan audit koin
146. Audit tombol
147. Audit UI
148. Monitor performa game
149. Responsible play center
150. Gold Master verification

## Ketentuan final dan penyempurnaan
- 13 game: Bingo 75, Bingo Multiplayer, Ular Tangga, Ludo, Domino Gaple, Perang Kapal, Sambung Kotak, Catur, Zeus, Aztec, Kipas, Naga, Phoenix. Hapus dari katalog Bingo Kilat, Suit, Tebak Emoji, Tebak Gambar, Gomoku, Connect Four, Tic Tac Toe, Kartu Warna, Reversi, Kuis Cepat, Tebak Kata, Tebak Angka, Memory Match; pertahankan data historis.
- Kedua Bingo manusia saja. Enam game papan: AI lokal APK dan multiplayer; Mudah, Normal, Sulit, Extreme. AI fair, worker lokal, tidak membaca informasi tersembunyi. Login dan internet tetap sesuai kebijakan V155; AI lokal bukan izin offline otomatis.
- Slot simulasi nonredeemable, tidak dapat dibeli dengan uang, tidak ada transfer antarpemain. Zeus multiplier petir; Aztec transformasi simbol; Kipas kolom Wild; Naga Wild bergerak/persisten; Phoenix simbol terbakar dan diganti. Mekanisme, simbol, bonus, audio, latar, Big/Mega/Super berbeda. Zonk, Small, Normal, Big, Mega, Super; Wild/Scatter/Free Spin/Total Win terpisah. Target RTP simulasi 95% masing-masing, bukan peluang menang; hit rate/net win rate belum ditentukan, paytable/grid/distribusi belum final. Hasil acak transparan, tidak dimanipulasi menurut akun/saldo/riwayat. Validasi tepercaya atau fitur dikunci.
- Koin baru nol; admin saja memberi, pemain hanya mengembalikan ke admin; bulk berdasarkan username, preview, konfirmasi, audit, tanpa edit saldo langsung. Ledger terpisah, idempotensi.
- EXP level 1–100; Bronze 1–10, Silver 11–20, Gold 21–35, Platinum 36–50, Diamond 51–70, Master 71–90, Legend 91–100. Baru EXP0, pertahankan EXP lama. Menang/seri/kalah: Bingo masing-masing 100/–/15; Ular Tangga 40/–/10; Ludo 60/–/15; Domino 50/20/10; Perang Kapal 60/20/15; Sambung Kotak 40/15/10; Catur 80/30/15. AI multiplier 25/50/75/100%. Tanpa EXP slot, quit, duplikasi, transfer atau hadiah koin otomatis. Kurva level belum final. Hadiah kosmetik; koreksi admin diaudit.
- Dua tema saja: Royal Obsidian Gold default (#08090D, #191B23, #D4AF37, #F5D98B, #FFF4D6), Galactic Sapphire Diamond (#050D20, #102A56, #287BFF, #73DFFF, #E5EFFF). Teks solid, tanpa glow fungsional, kontras WCAG AA 4.5:1 normal, 3:1 besar, target 16sp isi; uji semua halaman, state, ukuran layar, Low–Ultra, font scaling. Logo asli, kartu bawah, online hijau atas tengah. Aset WebP/SVG lokal, grafis 3D ringan Catur, Ludo, Domino, Perang Kapal. Beranda premium, navigasi sederhana, chat global.
- Keamanan: Firebase Auth, verifikasi email, UID permanen, sesi aman, perangkat aktif, login mencurigakan, recovery, Rules, anti-cheat, koin/EXP, audit admin, backup terenkripsi. Security Center: verifikasi email, ganti password, perangkat, riwayat login/koin/EXP, logout semua, laporan, recovery. Simpan kunci cadangan di luar arsip dan repository. Validasi sensitif tepercaya; fail closed bila Spark tidak memadai. Rp0 target, bukan jaminan.
- Recovery: autosave langkah sah, auto resume jika satu sesi aktif, AI pause lokal, multiplayer tetap berjalan/timer aktif, reconnect state terbaru, selesai/kedaluwarsa tampil hasil, slot pulihkan transaksi/bonus tepercaya tanpa debit/hadiah ganda, cegah EXP ganda. Pulihkan setelah force close, restart, jaringan putus, perangkat berganti jika sesi online masih berlaku.
- 20 penyempurnaan: Smart Launch, Login, Loading, Touch, Navigation, Room Invitation, Rematch, skill matchmaking, Friend System, Favorite Player, Do Not Disturb, Spectator, per-game settings, safe cache cleanup, on-demand assets, adaptive AI, error recovery, admin security alerts, backup preview, release verification. Gabungkan ke 150 poin tanpa duplikasi.
- Pertahankan lima menu admin yang sederhana, profil modern, aksesibilitas, privasi dan data pemain. Jangan mengubah main atau produksi, jangan rilis tanpa persetujuan. Tidak memakai layanan berbayar. Uji HP fisik sebelum rilis; jangan menganggap hasil emulator sebagai bukti fisik.

---
# Gate rilis (semua belum diverifikasi)
- [ ] Basis V155 dan bukti tersimpan
- [ ] 13 game end-to-end; enam AI; Bingo tanpa bot
- [ ] Lima slot simulasi dan paytable transparan
- [ ] Auth, Rules, ledger, EXP, anti-duplikasi, backend tepercaya
- [ ] Backup/restore dan retensi
- [ ] Dua tema seluruh layar, kontras dan aksesibilitas
- [ ] Recovery AI/multiplayer/transaksi
- [ ] Admin dan fitur sosial
- [ ] FPS stabil, RAM, baterai, jaringan, soak
- [ ] Spark Rp0 dan kuota seluruh layanan
- [ ] HP fisik, rotasi, touch, haptic, reconnect
- [ ] APK signed, SHA256, upgrade V154/V155 yang relevan, data utuh
- [ ] Privasi, klasifikasi dan distribusi
- [ ] Persetujuan eksplisit pemilik sebelum produksi/rilis
