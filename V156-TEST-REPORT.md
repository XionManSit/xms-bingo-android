# Uji V156

## T06zj · Probe Android API 36/WebView

Run [50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231), source `de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4`: Android job success pada API 36 / WebView 133.0.6943.137, debug APK, synthetic session, emulator terisolasi. Worker asset 200, bundled=true, imports=false. 17 papan dibuka dalam 61 detik; 12 langkah Catur legal pada tiga sesi berurutan, 4 respons/sesi, 219–602 ms; tidak ada timeout. Termination, orientasi, isolasi akhir dan runtime gate lulus; 0 exception/crash/ANR.

rAF p95 933.4 ms dan max 3050.1 ms bukan ukuran FPS compositor stabil. Run melewati probe, bukan soak panjang atau uji perangkat fisik. Tidak ada artifact diunggah; log run menjadi bukti. Dua warning deprecation action v4 tidak menggagalkan job. Rincian: `evidence/v156-worker-android-50604160231.txt`.

## T06zi · Regresi lifecycle Worker pada Termux

Lulus `node --check` pada tujuh berkas terkait, uji protokol Worker sumber/bundel dengan delapan respons Catur berturut-turut per varian, matriks 6 game × 4 level, regresi Extreme/Normal, perft Catur 20/400/8902, dan `git diff --check`. Rincian di `evidence/v156-worker-fix-termux.txt`.

Uji Chromium/Playwright dan Android AVD tidak dijalankan karena Termux ini tidak menyediakan Chromium, node_modules, aset `www`, atau `adb`. Tidak ada klaim lulus Android; hasil pada WebView API 36 masih terbuka.

## T06zh · Uji signed untuk revisi handshake Worker

Regresi Chromium lokal 60 detik pada handshake lulus dengan 355 pembukaan papan, 60 balasan Catur dan nol error. Build signed dan soak baru dipicu di branch kandidat.

## T01h · Audit status Free Spin dalam arsip

Firestore Emulator lulus untuk lima tema, 11 entri ledger dan arsip terenkripsi. Status hilang, duplikat, jumlah Free Spin dan carry yang berubah ditolak. Tiga puluh dua akses langsung klien tetap ditolak.

## T06zg · Pisahkan inisialisasi dari pencarian AI

Run 50468450201 meluluskan isolasi dan gerbang runtime serta pembukaan enam papan. Sampel 60 detik belum tuntas. Node memeriksa sintaks dan build 113 aset lulus. Chromium serta Android dijalankan pada koreksi ini.

## T06zf · Regresi Worker gabungan dan verifikasi signed privat

Regresi Chromium 60 detik lulus pada 374 pembukaan papan, 63 balasan Catur dan nol error. Katalog, penolakan tamu, gerbang room dan lima kartu slot terkunci lulus.

## T06ze · Bundel dependensi Worker di APK

Run 50467885744 memberi diagnosis cold-start. Build embedded menghasilkan 113 aset dan Node memverifikasi sintaks Worker gabungan. QA Chromium dan Android berjalan.

## T06zd · Bandingkan jalur Worker Catur dalam APK

Run 50467434938: aset Worker HTTP 200, emulator tetap terisolasi, nol crash/ANR, balasan Catur belum muncul. Chromium loopback menghasilkan langkah legal pada kedua pengaturan intersepsi. Sintaks probe pembanding lulus.

## T06zc · Uji pemuatan Worker tanpa intersepsi CDP

Run 50466940165 kembali membuka Ludo dan papan Catur dan lulus gerbang runtime. Balasan AI gagal. Pemeriksaan sintaks Node dan shell lulus setelah perubahan probe.

## T06zb · Ludo dan papan Catur native lulus pembukaan

Run 50449892435 mencatat nol crash/ANR dan timeout pada balasan AI pertama setelah papan Catur siap. Belum ada sampel frame 60 detik. Sintaks probe lulus.

## T06za · Uji jalur grafis alternatif Android

Run 50449433100 lulus katalog, sesi dan pemilih Eco. Papan pertama dan pemeriksaan runtime akhir belum terverifikasi. Sintaks Node dan shell pengulangan lulus.

## T06z · Pisahkan gameplay Android dari HWUI

Run 50448802128 lulus pemasangan APK, isolasi, katalog dan sesi sintetis. HWUI dan pemeriksaan runtime akhir belum terukur. Node memverifikasi sintaks probe yang dipisahkan.

## T04j · Gabungkan spin identik dalam satu proses demo

Uji protokol dan beban loopback lulus pada Auth, RTDB dan Firestore Emulator. Lima tema, 30 spin unik, 30 duplikat digabung, nol 503, dan saldo cocok. P95 kedua kelompok 312 ms pada sampel ini.

## T06y · Probe alternatif Android API 36

Pemeriksaan sintaks Node dan shell serta parser HWUI lulus. Hasil Android menunggu CI.

## T06x · Rekap bukti Android dan gerbang rilis

Paket signed tetap cocok dengan 118 masukan runtime dan konfigurasi build. Metadata 1.56.0 (15601) menetapkan publish=false. Tidak ada HP fisik pada daftar ADB. FPS dan hasil AI Android dari run terakhir belum terukur.

## T06w · Sinkronisasi fixture Auth Android

Simpan status profile=false dan hasil runtime. Pemeriksaan sintaks perbaikan lulus.

## T06v · Metrik Android tanpa domain Performance CDP

Run 50443793494 memberi bukti pemilih AI native dan timeout Performance.enable. Perubahan alat uji lulus pemeriksaan sintaks.

## T06u · Pisahkan metrik AI dari tahap pemuatan Catur

Simpan bukti timeout dan verifikasi sintaks. Tidak ada hasil FPS Android sah dari run tersebut. Soak Chromium 30 menit tetap sah untuk jalur Chromium.

## T06t · Diagnostik pengukuran AI Android

Run 50442462720 attempt 2 membuktikan login sintetis masuk gerbang online Android. Pembacaan FPS dan AI belum dihasilkan. Sintaks probe yang dipersempit lulus.

## T06s · Katalog dan rotasi Android terverifikasi

Run 50441795485 lulus pemeriksaan awal dan rotasi, lalu timeout di Runtime.evaluate. Ubah urutan probe agar AI diuji sebelum rotasi, pisahkan pemeriksaan sesi sintetis dan tambahkan diagnostik dialog. Sintaks lulus.

## T06r · Batas waktu AVD dan diagnostik CI

Sintaks workflow dan shell lulus. Run 50440396165 melewati build debug tetapi masih berada di langkah AVD lebih dari 12 menit ketika checkpoint disimpan.

## T06q · Sinkronisasi pemuatan katalog Android

Run 50439964625 masuk ke WebView dan melaporkan daftar kosong saat pemeriksaan awal. AVD mencatat nol crash/ANR. Perbaikan waktu tunggu lulus sintaks.

## T06p · Pemeriksaan kesiapan WebView

Run 50439539389 lulus build debug, isolasi dan pemeriksaan runtime dengan nol crash/ANR. Pengukuran terhenti di serialisasi objek sebelum pengujian papan. Sintaks perbaikan lulus.

## T06o · Verifikasi data akun dari V155

Uji ulang mengganti asumsi metadata XMS_BUILD yang belum tersedia di V155. Tiga pemeriksaan migrasi lulus, termasuk dua entri ledger tidak berubah dan saldo 45.

## T04i · Beban lima tema slot sintetis

Percobaan pertama menghasilkan HTTP 503 karena lock timeout emulator. Uji ulang dengan pemulihan terbatas berdasarkan ID lulus dengan satu respons 503 dan tanpa entri ganda. P95 penyelesaian dua kelompok 3.785/5.433 ms. P95 pemulihan 73 ms.

## T06n · Transport debug Android WebView

Run 50439155598 memverifikasi APK dan startup 4.042 ms pada satu AVD. Probe pengukuran gagal di koneksi Playwright. Node memvalidasi sintaks perbaikan.

## T06m · Pengukuran WebView Android terisolasi

Sintaks Node dan shell, pembatasan branch dan uji parser HWUI lulus. Pengukuran Android menunggu hasil GitHub Actions.

## T01g · Pemulihan sintetis di Firestore Emulator

Audit arsip lokal dan uji Firestore demo lulus. Dua permintaan bersamaan memakai satu staging, arsip ledger cacat tidak menulis, dan perubahan potongan ditolak.

## T04h · Jalur HTTP slot khusus emulator

Pembatasan HTTP, input, identitas, penolakan saldo nol, pengulangan paralel, isolasi UID, pengembalian dan akun diblokir lulus. Project non-demo ditolak. Bukti di evidence/v156-demo-slot-http.txt.

## T05c · Keyboard dan navigasi responsif

Dialog login muat tanpa overflow horizontal. Lima target navigasi berada dalam viewport dengan tinggi minimal 44 CSS px. Bukti di evidence/v156-responsive.txt.

## T06l · Signed terbaru, soak 30 menit dan jaringan Bingo

Actions 50389832618 lulus. APK SHA-256 84ada3342be01e047d9a947d33208dea2bf6586cda04f7c911a0a612d9004515. Soak 14.576 pembukaan, 2.430 balasan Catur, nol error. SSE 232 dibanding 276 REST, payload total 126.312 dibanding 115.782 byte.

## T03m · Perbandingan AI Extreme dengan Normal

Extreme menang 16, Normal menang 3, dan satu Catur mencapai batas langkah uji. Waktu keputusan host dicatat. Bukti di evidence/v156-ai-duels.txt.

## T03l · Enam papan multiplayer tuntas di emulator

Ular Tangga, Ludo, Gaple, Perang Kapal, Sambung Kotak dan Catur lulus. Empat judul tercatat 642 permintaan RTDB sukses. Bukti di evidence/v156-board-rooms.txt.

## T06k · Audit bukti dan kebijakan distribusi

Bukti yang sudah ada dipetakan ke butir spesifikasi. Rujukan resmi ditinjau. Rating, kelayakan wilayah dan publikasi masih menunggu verifikasi dan persetujuan.

## T05b · Koreksi identitas visual kandidat

Kedua tema, indikator online, label V156 dan jumlah katalog 13 lulus di Chromium. Force Update dan rollback admin juga lulus. Bukti di evidence/v156-visual-qa.txt.

## T01f · Pratinjau retensi cadangan lokal

Fixture lulus penahanan dua cadangan minimum, penandaan arsip kadaluwarsa, pemisahan arsip rusak atau bertanggal mendatang. Bukti di evidence/v156-retention.txt.

## T01e · Smart Restore dengan audit ledger V156

Pratinjau tanpa tulis dan proteksi overwrite lulus. Arsip sintetis 11 entri dipulihkan dan direkonsiliasi. Arsip tidak konsisten atau lintas cakupan ditolak. Bukti di evidence/v156-smart-restore.txt.

## T05a · Dua palet V156 dan indikator online

Enam layar Chromium lulus warna semantik dan pemeriksaan kontras dasar. Navigasi tema dan Force Update lulus. Bukti di evidence/v156-themes.txt. Build signed dan soak 30 menit pada sumber baru berlangsung melalui workflow.

## T04g · Lima tema slot dan isolasi ledger

Kelima tema lulus satu putaran resmi internal per tema, 11 entri direkonsiliasi, 32 akses Firestore langsung ditolak. Bukti di evidence/v156-slot-five.txt.

## T06j · Retensi dan rekonsiliasi ledger lama

UID yang sama membaca pemberian 50, pengembalian 5, saldo 45, profil dan statistik tidak berubah. Bukti di evidence/v156-legacy-ledger.txt.

## T06i · Smoke ketahanan AI dan gerbang biaya

61 detik, 289 papan Extreme, 49 balasan Catur, nol error dan tidak ada papan yatim. Heap dan listener dicatat dua kali. Bukti di evidence/v156-soak-smoke.txt.

## T06h · Pemulihan tautan akun lama V156

Login username memperbaiki UID dan indeks. Nama profil, statistik, saldo lama, dan satu akun tetap terjaga. Bukti di evidence/v156-legacy-link.txt.

## T06g · Retensi akun sintetis V154 ke V156

Akun bertaut mempertahankan UID, profil, indeks, statistik, saldo lama, lima preferensi dan ID perangkat. Jumlah akun tetap satu. Bukti di evidence/v156-account-migration.txt. Changelog kandidat tersedia.

## T06f · Signed V156 dan upgrade V154 lulus

Package, 113 aset, SHA-256, UID Android, waktu pemasangan, direktori data, suara OFF dan restart lulus. Bukti di evidence/v156-signed-upgrade.txt dan evidence/v156-bingo-sse.txt.

## T06e · Workflow signed privat dan upgrade offline

Struktur YAML dan sintaks keenam langkah shell lulus. Sertifikat pengiriman yang sudah ada berhasil mengenkripsi data sintetis. Status build dan pemasangan native menunggu hasil Actions.

## T06d · Retensi preferensi dari aset APK V154 ke V156

Lima preferensi dan ID perangkat sintetis bertahan. Ekspor V154 dapat dipulihkan. Gerbang tamu tetap terkunci. Bukti di evidence/v156-webview-migration.txt.

## T03k · Pertandingan dan pemulihan dua Bingo di emulator

Bingo 75 lulus pembuatan room, persetujuan, undian, sambung ulang dan pemenang. Bingo Multiplayer lulus Ready, pergantian giliran, sambung ulang dan bukti lima garis. Bukti di evidence/v156-bingo-rooms.txt.

## T06c · Baseline resmi V154 untuk verifikasi upgrade

aapt dan apksigner lulus untuk V154. Kandidat debug V156 ditolak sebagai pasangan upgrade. Bukti di evidence/v156-upgrade-preflight.txt.

## T06b · APK debug V156 terverifikasi

113 aset APK cocok byte per byte dengan aset tertanam. SHA-256 dicatat di evidence/v156-debug-apk.txt. Tidak ada uji instalasi, rilis signed atau upgrade.

## T06a · Identitas Android V156 dan Force Update

Konfigurasi proyek native baru serta kesamaan versi aset lulus. Chromium lulus gerbang versi, penolakan update tak tersedia, konfirmasi admin dan rollback. Percobaan APK debug berhenti pada unduhan Gradle; signed APK dan upgrade belum diuji. Bukti di evidence/v156-build-identity.txt.

## T04f · Penyelesaian slot atomik di emulator

Firestore Emulator lulus empat retry, dua permintaan berbeda bersamaan, isolasi UID, kontrol jeda, Free Spin tertunda, batas saldo, arsip dan regresi grant/return. Bukti di evidence/v156-slot-settle.txt.

## T04e · Model slot bersama dan RNG kandidat

Statistik dasar lima tema dan seluruh hasil Free Spin tereproduksi. Bukti di evidence/v156-slot-model.txt.

## T04d · Simulasi RTP lima slot dengan Free Spin

Lulus lima juta putaran validasi berbiaya virtual, 30.214 putaran gratis diselesaikan, RTP 94,681%–96,758%. Hasil dasar T04b direproduksi persis. Bukti di evidence/v156-slot-math-free.txt.

## T04c · Aturan kandidat Scatter dan Free Spin

Lulus 60 kombinasi jumlah Scatter dan sisa putaran, 10 input cacat dan regresi lima bonus. Bukti di evidence/v156-free-spin.txt.

## T03j · Gerbang sesi dan jaringan dua Bingo

Kedua halaman ditolak untuk tamu, dibuka dengan sesi sintetis, dilepas saat koneksi putus, serta tidak terbuka otomatis saat koneksi pulih. Bukti di evidence/v156-bingo-gate.txt.

## T03i · Kunci jalur ranking V155 pada kandidat V156

Build 113 aset dan uji Chromium lulus. Menu ranking tidak meminta konfigurasi lama. Katalog 13 kartu, lima slot terkunci dan room Catur tetap lulus. Bukti di evidence/v156-rank-gate.txt.

## T04b · Uji matematika lima prototipe slot

Lulus 1,5 juta putaran kalibrasi dan lima juta putaran validasi. RTP sampel 94,676%–96,821%. Bukti di evidence/v156-slot-math.txt.

## T03h · Dua pemain emulator dan penyelesaian EXP V156

Emulator Auth/RTDB/Firestore lulus untuk Catur dan 24 langkah Sambung Kotak, sambung ulang, pengulangan permintaan dan isolasi EXP. Regresi ledger EXP lulus. Bukti di evidence/v156-ranked.txt.

## T03g · Pulihkan tingkat dan langkah AI setelah reconnect

HIJAU tidak ada autoplay. Tingkat Normal dan riwayat dua langkah sama setelah pemulihan. KUNING restart Android, perubahan perangkat dan akun nyata.

## T03f · Enam pertandingan AI V156 mencapai hasil

HIJAU enam pertandingan Extreme selesai, tanpa error halaman atau worker tersisa. Catur p95 279 ms pada host pengujian. Tidak ada peringkat atau EXP resmi.

## T04a · Prototipe mekanisme lima bonus slot

HIJAU lima bonus dan delapan penolakan di Node. Tidak ada perubahan wallet, backend aktif, atau tes RTP. Pertandingan AI enam papan masih berjalan terpisah.

## T03e · Empat tingkat AI untuk enam papan

HIJAU 24 kombinasi tahap awal, empat balasan bot Catur dan uji langkah legal. KUNING pertandingan lengkap, perangkat fisik serta pemverifikasi resmi.

## T03d · Katalog V156 di UI dan validasi room papan

HIJAU build aset dan Chromium lokal. 13 kartu, 6 pilihan papan/AI, tamu ditolak, lima slot terkunci, room Catur berawalan dan numerik diterima. Judul pensiun serta konflik ditolak tanpa penulisan room. KUNING multiplayer nyata dan APK.

## T03c · Keluarkan integrasi Google dari V156

HIJAU pemeriksaan diff dan cakupan. Pengujian Google yang sudah lulus disimpan sebagai riwayat. Tidak ada perubahan runtime atau data eksternal.

## T03b · Kontrak kompatibilitas room V156

HIJAU judul aktif dan kode lama lulus, judul konflik atau pensiun ditolak. KUNING koneksi Google untuk proyek baru belum tersedia karena runtime browser gagal dan OAuth scope API belum diberikan ke sesi ini.

## T01h · Pemasang Apps Script API dan verifikasi sintetis

HIJAU API dan Apps Script pada simulasi lokal. KUNING akses browser tidak tersedia, Script ID dan persetujuan OAuth proyek belum terverifikasi. Tidak ada unggahan atau trigger Google yang dibuat dari sesi ini.

## T03a · Kontrak katalog 13 judul dan mode

HIJAU kontrak 13 judul, 6 AI dengan empat tingkat, 2 Bingo manusia dan 5 tema slot. Regresi EXP 116 kasus sah dan 57 penolakan lulus. KUNING integrasi UI, lintas perangkat dan permainan end-to-end.

## T01g · Operasi backup Sheets sintetis

HIJAU mock Apps Script dan round-trip AES-GCM lokal. Pemilik melaporkan testKoneksi lama berhasil di Google. Fungsi baru belum dieksekusi pada Google.

## T02d · Pembatasan mutasi koin dalam transaksi

HIJAU Firestore Emulator: kunci per akun, jeda global, penolakan revisi lama dan pembukaan kembali. Grant, pengembalian, replay dan audit snapshot tetap lulus. KUNING kontrol UI dan akun lintas layanan.

## T02c · Rekonsiliasi saldo dan audit koin V156

HIJAU dua wallet dan tiga entri pada Firestore Emulator cocok. Tujuh snapshot yang diubah ditolak. Regresi batch dan pengembalian terdampak tetap lulus.

## T02b · Pengembalian koin dan rekonsiliasi permintaan

HIJAU empat replay pengembalian identik, empat penolakan, satu debit dan satu audit. Regresi preview batch terdampak tetap lulus di Firestore Emulator. KUNING UI, integrasi jalur tepercaya dan penerapan pembatasan akun.

## T02a · Preview dan konfirmasi koin admin

HIJAU Firestore Emulator: preview tanpa mutasi saldo, empat konfirmasi serentak satu hasil, delapan penolakan. Saldo V155 tetap terpisah. KUNING UI, endpoint, pembatasan akun lintas layanan dan biaya aktual.

## T01f · Adapter arsip sintetis untuk Sheets

HIJAU pengujian dengan tiruan Apps Script: dua sel, replay, round-trip terenkripsi, lima penolakan dan pelepasan kunci. KUNING eksekusi Google, biaya aktual, penjadwalan dan retensi.

## T01e · Sesi terverifikasi dan audit arsip lintas ledger

HIJAU Auth dan RTDB Emulator: lima konteks sah, 12 penolakan, dan login ulang setelah pencabutan. Audit arsip sintetis: tujuh ketidakkonsistenan terdeteksi. Tidak ada deployment atau akses akun nyata.

## T01d · Rekonsiliasi snapshot EXP dan aturan akses

HIJAU snapshot terenkripsi lolos rekonsiliasi, enam perubahan ditolak, 32 percobaan akses klien ditolak, replay dan overflow tetap lulus. KUNING cadangan lintas akun, Sheets, Apps Script dan jadwal belum diuji.

## T01c · Pratinjau dan pemulihan berkas cadangan sintetis

HIJAU byte pulih identik, pratinjau tanpa penulisan, izin 0600, penolakan overwrite dan header rusak. KUNING arsip lintas koleksi, adapter Sheets, jadwal dan validasi Rp0.

## T01b · Ledger EXP atomik dan enkripsi cadangan

HIJAU Firestore Emulator terisolasi. Empat replay konsisten, rollback overflow, delapan kasus tidak sah, isolasi data V155 berdasarkan jalur. Cadangan sintetis dipulihkan setelah verifikasi tag, hash dan sumber. KUNING pemverifikasi pertandingan V156, integrasi backup, jadwal dan kuota.

## T01a · Aturan EXP dan jenjang

HIJAU 116 kombinasi sah, 57 penolakan, seluruh 100 level dan tujuh level tidak valid. KUNING transaksi resmi, duplikasi hasil, impor nilai lama dan kurva level.

## T00 · Bekukan basis dan petakan 150 poin

HIJAU dua SHA-256 ZIP GitHub, kedua SHA APK V155, 10.805 detik Android dan 10.833 detik Chromium. KUNING HP fisik, biaya, migrasi gabungan dan backend V156.

## T00 · Bekukan basis dan petakan 150 poin

HIJAU dua SHA-256 ZIP GitHub, kedua SHA APK V155, 10.805 detik Android dan 10.833 detik Chromium. KUNING uji HP fisik, RPM biaya, migrasi gabungan dan backend V156.

Lihat V156-TRANSITION.md dan V156-SPEC.md.
