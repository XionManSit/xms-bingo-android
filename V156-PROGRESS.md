# Progres V156

## T06zj · Workflow Android terisolasi untuk branch fix

Workflow native probe berjalan sukses pada branch `hermes-v156-worker-fix`, run [50604160231](https://github.com/XionManSit/xms-bingo-android/actions/runs/50604160231), source `de1c0b923f7d3e1eba84c65a894cdaae9d97c0f4`. Build debug tanpa release credentials lulus pada Android API 36 / WebView 133.0.6943.137; aset Worker 200, bundled=true, imports=false. Synthetic session dan isolasi emulator lulus.

Probe 61 detik membuka 17 papan dan menyelesaikan 12 respons Catur legal dalam tiga sesi (empat per sesi). Respons Worker 219–602 ms, tidak ada timeout. Close/termination, orientasi, isolasi akhir, runtime gate lulus; 0 exception, 0 crash/ANR. Artifact upload dilewati di branch fix. Bukti log dan metrik: [v156-worker-android-50604160231.txt](evidence/v156-worker-android-50604160231.txt).

Run bukan bukti FPS compositor stabil: rAF p95 933.4 ms, max 3050.1 ms. Perangkat fisik, soak panjang, signed build dan upgrade tetap terbuka. Dua warning Actions terkait deprecation action versi v4; bukan kegagalan job.

## T06zi · Lifecycle Worker AI dan regresi protokol

Branch lokal terpisah `hermes-v156-worker-fix` dibuat dari hasil fetch kandidat `51a0e3b122c3fd4fdfc760db8c2a930f9eaa91fc`. Setelah fetch, remote kandidat tidak memiliki perubahan baru; kode di HEAD belum memperbaiki timeout Worker kedua.

Worker kini memakai satu instance per sesi papan, handshake bertipe, ID sesi/permintaan, request serial, error terstruktur, diagnostik per fase, timeout startup dan respons terpisah, serta teardown saat papan diganti/ditutup atau sesi dibatalkan. Probe Android kini memakai protokol produksi dan mencoba empat respons Catur berturut-turut dalam satu sesi. Regresi Node untuk Worker sumber/bundel dan uji AI murni lulus di Termux.

Android, Chromium, dan APK belum diuji pada branch ini: Termux tidak memiliki adb, Chromium, node_modules, atau aset www. Gerbang Android tetap terbuka. Bukti Termux: [v156-worker-fix-termux.txt](evidence/v156-worker-fix-termux.txt). Commit `85bf410` sudah dipush ke branch Hermes; source Android belum dijalankan.

## T06zh · Uji signed untuk revisi handshake Worker

Workflow signed memantau perubahan sumber AI. Job signing tetap serial, sementara soak Chromium yang hanya membaca sumber dapat berjalan independen agar perbaikan tidak tertahan di belakang soak commit lama.

Regresi Chromium lokal 60 detik pada handshake lulus dengan 355 pembukaan papan, 60 balasan Catur dan nol error. Build signed dan soak baru dipicu di branch kandidat.

## T01h · Audit status Free Spin dalam arsip

Cocokkan status Free Spin dan carry per tema dalam ekspor dengan status hasil rekonstruksi tanda terima. Cadangan lama tanpa dokumen slotState tetap bisa diaudit dari ledger.

Firestore Emulator lulus untuk lima tema, 11 entri ledger dan arsip terenkripsi. Status hilang, duplikat, jumlah Free Spin dan carry yang berubah ditolak. Tiga puluh dua akses langsung klien tetap ditolak.

## T06zg · Pisahkan inisialisasi dari pencarian AI

Bundle terbaru membuka enam papan dan mendapat satu balasan Catur, tetapi Worker baru pada siklus berikutnya kembali timeout. Pisahkan batas startup Worker dari anggaran pencarian dengan sinyal ready. Pilihan tingkat, strategi dan validasi langkah tidak diubah.

Run 50468450201 meluluskan isolasi dan gerbang runtime serta pembukaan enam papan. Sampel 60 detik belum tuntas. Node memeriksa sintaks dan build 113 aset lulus. Chromium serta Android dijalankan pada koreksi ini.

## T06zf · Regresi Worker gabungan dan verifikasi signed privat

Build embedded baru memverifikasi bundle Worker yang sama dengan APK. Workflow signed rutin memperhitungkan perubahan pada persiapan aset Android dan menjalankan verifikasi kandidat privat beserta soak.

Regresi Chromium 60 detik lulus pada 374 pembukaan papan, 63 balasan Catur dan nol error. Katalog, penolakan tamu, gerbang room dan lima kartu slot terkunci lulus.

## T06ze · Bundel dependensi Worker di APK

Probe Android menemukan importScripts gagal memuat xms-bot135.js saat Worker Catur pertama dibuka. Worker satu paket menghasilkan langkah legal pada AVD. Build Android sekarang menggabungkan dua dependensi ke aset Worker yang sama. Kode sumber mesin permainan tidak berubah.

Run 50467885744 memberi diagnosis cold-start. Build embedded menghasilkan 113 aset dan Node memverifikasi sintaks Worker gabungan. QA Chromium dan Android berjalan.

## T06zd · Bandingkan jalur Worker Catur dalam APK

Worker Catur masih timeout meski intersepsi DevTools dilepas dan aset JavaScript tersedia. Tambahkan pembanding sintetis antara URL aset langsung dan Blob berisi dependensi yang sama. Pengujian tetap melaporkan kegagalan gameplay yang asli.

Run 50467434938: aset Worker HTTP 200, emulator tetap terisolasi, nol crash/ANR, balasan Catur belum muncul. Chromium loopback menghasilkan langkah legal pada kedua pengaturan intersepsi. Sintaks probe pembanding lulus.

## T06zc · Uji pemuatan Worker tanpa intersepsi CDP

Run diagnostik melihat satu langkah pemain, sesi tetap valid, dan Worker Catur dihentikan tanpa pesan balasan. Lepas intersepsi Fetch sebelum gameplay pada AVD yang sudah terisolasi. Verifikasi isolasi kembali setelah uji dan catat respons aset Worker.

Run 50466940165 kembali membuka Ludo dan papan Catur dan lulus gerbang runtime. Balasan AI gagal. Pemeriksaan sintaks Node dan shell lulus setelah perubahan probe.

## T06zb · Ludo dan papan Catur native lulus pembukaan

SWANGLE API 36 membuka Ludo dan Catur melalui APK debug serta meluluskan pemeriksaan runtime. Tambahkan pengamatan Worker di alat uji Catur dan simpan status UI bila balasan gagal.

Run 50449892435 mencatat nol crash/ANR dan timeout pada balasan AI pertama setelah papan Catur siap. Belum ada sampel frame 60 detik. Sintaks probe lulus.

## T06za · Uji jalur grafis alternatif Android

Timeout ADB dan WebView kembali terjadi di urutan Catur meski probe sudah tidak meminta data HWUI atau memori. Coba SWANGLE dengan tampilan 720×1600, mulai dari Ludo, dan pisahkan pemilihan dari tombol mulai.

Run 50449433100 lulus katalog, sesi dan pemilih Eco. Papan pertama dan pemeriksaan runtime akhir belum terverifikasi. Sintaks Node dan shell pengulangan lulus.

## T06z · Pisahkan gameplay Android dari HWUI

API 36 dengan WebView 133 membuka katalog dan sesi sintetis. Perintah HWUI awal timeout sebelum papan dibuka dan transport ADB ikut berhenti. Hapus pembacaan HWUI dan memori dari jalur pengujian gameplay. Probe tetap mencatat interval callback WebView dan balasan Catur secara langsung.

Run 50448802128 lulus pemasangan APK, isolasi, katalog dan sesi sintetis. HWUI dan pemeriksaan runtime akhir belum terukur. Node memverifikasi sintaks probe yang dipisahkan.

## T04j · Gabungkan spin identik dalam satu proses demo

Permintaan spin paralel dengan token dan body identik berbagi operasi Firestore yang sama. Setiap pemanggil tetap diverifikasi. Firestore memegang idempotensi dan ledger.

Uji protokol dan beban loopback lulus pada Auth, RTDB dan Firestore Emulator. Lima tema, 30 spin unik, 30 duplikat digabung, nol 503, dan saldo cocok. P95 kedua kelompok 312 ms pada sampel ini.

## T06y · Probe alternatif Android API 36

Ganti AVD API 35 ke API 36 dan simpan bukti AI sebelum diagnostik ADB akhir. Catat versi WebView serta hasil crash/ANR secara terpisah. APK signed dan jalur produksi tidak terpengaruh.

Pemeriksaan sintaks Node dan shell serta parser HWUI lulus. Hasil Android menunggu CI.

## T06x · Rekap bukti Android dan gerbang rilis

Run 50444702156 lulus pemasangan debug, katalog, sesi sintetis setelah inisialisasi Firebase dan pemilih AI Eco. ADB berhenti saat membaca memori setelah pemilih dibuka, kemudian pemeriksaan runtime akhir ikut timeout. Bukti rotasi dan soak Chromium dari run lain tetap berlaku.

Paket signed tetap cocok dengan 118 masukan runtime dan konfigurasi build. Metadata 1.56.0 (15601) menetapkan publish=false. Tidak ada HP fisik pada daftar ADB. FPS dan hasil AI Android dari run terakhir belum terukur.

## T06w · Sinkronisasi fixture Auth Android

Run 50444285567 lulus katalog dan pemeriksaan runtime dengan nol crash/ANR, sementara profil sintetis hilang sebelum pengukuran. Probe sekarang menunggu inisialisasi Firebase Auth asli selesai sebelum memasang fixture sintetis.

Simpan status profile=false dan hasil runtime. Pemeriksaan sintaks perbaikan lulus.

## T06v · Metrik Android tanpa domain Performance CDP

AVD lulus pemilih game AI dalam mode Eco setelah sesi sintetis diverifikasi. Probe tertahan pada Performance.enable. Ganti pembacaan melalui domain itu dengan PSS/RSS dan HWUI dari ADB, serta interval callback frame lokal.

Run 50443793494 memberi bukti pemilih AI native dan timeout Performance.enable. Perubahan alat uji lulus pemeriksaan sintaks.

## T06u · Pisahkan metrik AI dari tahap pemuatan Catur

Run 50443182321 membuktikan katalog, gerbang tamu, sesi sintetis, pengambilan memori awal dan pemasangan callback frame. Timeout terjadi pada urutan pembukaan papan Catur. Probe baru memakai grafis Eco dan mencatat pembukaan pemilih game, pilihan papan dan permintaan balasan secara terpisah.

Simpan bukti timeout dan verifikasi sintaks. Tidak ada hasil FPS Android sah dari run tersebut. Soak Chromium 30 menit tetap sah untuk jalur Chromium.

## T06t · Diagnostik pengukuran AI Android

Percobaan terkini meluluskan katalog, gerbang tamu dan sesi sintetis sebelum macet di Runtime.evaluate. Hapus pengubahan latensi CDP dan GC paksa dari jalur pengukuran. Fixture hanya mengatur indikator online WebView, sementara emulator tetap di airplane mode dan lalu lintas eksternal tetap diblokir.

Run 50442462720 attempt 2 membuktikan login sintetis masuk gerbang online Android. Pembacaan FPS dan AI belum dihasilkan. Sintaks probe yang dipersempit lulus.

## T06s · Katalog dan rotasi Android terverifikasi

APK debug 15601 pada API 35 menampilkan 13 judul, menolak tamu, dan memverifikasi screenshot 1920×1080 serta 1080×1920 saat native bridge berputar.

Run 50441795485 lulus pemeriksaan awal dan rotasi, lalu timeout di Runtime.evaluate. Ubah urutan probe agar AI diuji sebelum rotasi, pisahkan pemeriksaan sesi sintetis dan tambahkan diagnostik dialog. Sintaks lulus.

## T06r · Batas waktu AVD dan diagnostik CI

Tambahkan batas waktu SDK, pembuatan dan boot AVD serta diagnostik startup loopback untuk runner yang tertahan. Run sebelumnya dibiarkan berjalan.

Sintaks workflow dan shell lulus. Run 50440396165 melewati build debug tetapi masih berada di langkah AVD lebih dari 12 menit ketika checkpoint disimpan.

## T06q · Sinkronisasi pemuatan katalog Android

Probe menunggu iframe landing selesai dan splash ditutup agar pemeriksaan daftar game berjalan sesudah DOMContentLoaded. Tambahkan verifikasi kode WebView 15601 dan log kesiapan katalog.

Run 50439964625 masuk ke WebView dan melaporkan daftar kosong saat pemeriksaan awal. AVD mencatat nol crash/ANR. Perbaikan waktu tunggu lulus sintaks.

## T06p · Pemeriksaan kesiapan WebView

Sederhanakan hasil pemeriksaan kesiapan ke boolean. CDP sempat mencoba serialisasi objek Firebase yang bersiklus.

Run 50439539389 lulus build debug, isolasi dan pemeriksaan runtime dengan nol crash/ANR. Pengukuran terhenti di serialisasi objek sebelum pengujian papan. Sintaks perbaikan lulus.

## T06o · Verifikasi data akun dari V155

Sumber aset V155 dari checkpoint M44 dan aset V156 diuji dengan satu origin Chromium dan akun Firebase Emulator. UID, profil, statistik, ledger lama, saldo, lima preferensi serta ID perangkat bertahan.

Uji ulang mengganti asumsi metadata XMS_BUILD yang belum tersedia di V155. Tiga pemeriksaan migrasi lulus, termasuk dua entri ledger tidak berubah dan saldo 45.

## T04i · Beban lima tema slot sintetis

Uji lima akun pada lima tema, 30 spin unik dan 60 panggilan logis spin berpasangan. Validasi tanda terima, isolasi UID dan ledger akhir.

Percobaan pertama menghasilkan HTTP 503 karena lock timeout emulator. Uji ulang dengan pemulihan terbatas berdasarkan ID lulus dengan satu respons 503 dan tanpa entri ganda. P95 penyelesaian dua kelompok 3.785/5.433 ms. P95 pemulihan 73 ms.

## T06n · Transport debug Android WebView

Build debug M15601 berhasil dan AVD membuka aplikasi terisolasi. Ganti koneksi Playwright desktop dengan CDP WebView langsung setelah emulator menolak operasi pengelolaan konteks browser. Catat exit history setelah proses dihentikan oleh harness.

Run 50439155598 memverifikasi APK dan startup 4.042 ms pada satu AVD. Probe pengukuran gagal di koneksi Playwright. Node memvalidasi sintaks perbaikan.

## T06m · Pengukuran WebView Android terisolasi

Tambahkan workflow kandidat untuk APK debug dan AVD offline. Probe mengukur pembukaan enam papan, respons Catur Extreme, interval rAF, HWUI dan PSS/RSS serta mengambil bukti orientasi.

Sintaks Node dan shell, pembatasan branch dan uji parser HWUI lulus. Pengukuran Android menunggu hasil GitHub Actions.

## T01g · Pemulihan sintetis di Firestore Emulator

Smart Restore memvalidasi arsip terenkripsi dan menyimpan staging secara atomik di Firestore Emulator. Replay memakai salinan yang sama dan rekonsiliasi membaca kembali potongan.

Audit arsip lokal dan uji Firestore demo lulus. Dua permintaan bersamaan memakai satu staging, arsip ledger cacat tidak menulis, dan perubahan potongan ditolak.

## T04h · Jalur HTTP slot khusus emulator

Adapter loopback menautkan kontrak spin dan rekonsiliasi ke Auth, RTDB dan Firestore demo. APK dan endpoint produksi tetap terpisah.

Pembatasan HTTP, input, identitas, penolakan saldo nol, pengulangan paralel, isolasi UID, pengembalian dan akun diblokir lulus. Project non-demo ditolak. Bukti di evidence/v156-demo-slot-http.txt.

## T05c · Keyboard dan navigasi responsif

Uji UI pada 320×640, 390×844, 844×390 dan 820×1024. Keyboard membuka login dan fokus awal masuk ke username.

Dialog login muat tanpa overflow horizontal. Lima target navigasi berada dalam viewport dengan tinggi minimal 44 CSS px. Bukti di evidence/v156-responsive.txt.

## T06l · Signed terbaru, soak 30 menit dan jaringan Bingo

APK 1.56.0 (15601) dari 8c6a4ac lulus upgrade V154 di AVD offline. Soak Chromium 30 menit pada sumber yang sama selesai. Polling dan SSE diukur dengan beban Bingo sebanding.

Actions 50389832618 lulus. APK SHA-256 84ada3342be01e047d9a947d33208dea2bf6586cda04f7c911a0a612d9004515. Soak 14.576 pembukaan, 2.430 balasan Catur, nol error. SSE 232 dibanding 276 REST, payload total 126.312 dibanding 115.782 byte.

## T03m · Perbandingan AI Extreme dengan Normal

Lima judul diuji dalam 20 pertandingan berpasangan dengan dua benih dan kedua posisi pemain. Legalitas diperiksa pada setiap langkah.

Extreme menang 16, Normal menang 3, dan satu Catur mencapai batas langkah uji. Waktu keputusan host dicatat. Bukti di evidence/v156-ai-duels.txt.

## T03l · Enam papan multiplayer tuntas di emulator

Dua sesi Chromium dengan Firebase Auth/RTDB Emulator serta Rules repo menuntaskan enam papan aktif. Catur juga pulih di tengah pertandingan.

Ular Tangga, Ludo, Gaple, Perang Kapal, Sambung Kotak dan Catur lulus. Empat judul tercatat 642 permintaan RTDB sukses. Bukti di evidence/v156-board-rooms.txt.

## T06k · Audit bukti dan kebijakan distribusi

Perbarui matriks berdasarkan bukti checkout untuk backup, slot, koneksi, tema, Force Update, dan upgrade. Catat kebijakan Google Play mengenai rating konten dan iklan perjudian.

Bukti yang sudah ada dipetakan ke butir spesifikasi. Rujukan resmi ditinjau. Rating, kelayakan wilayah dan publikasi masih menunggu verifikasi dan persetujuan.

## T05b · Koreksi identitas visual kandidat

Hapus teks lama 26 game dan V155 dari layar kandidat. Tombol Arena dan navigasi aktif memakai aksen palet V156. Artefak tangkapan sintetis tersedia di workspace.

Kedua tema, indikator online, label V156 dan jumlah katalog 13 lulus di Chromium. Force Update dan rollback admin juga lulus. Bukti di evidence/v156-visual-qa.txt.

## T01f · Pratinjau retensi cadangan lokal

Rencana retensi memakai timestamp terautentikasi, umur arsip, dan jumlah minimum cadangan yang lolos audit. File tidak dihapus.

Fixture lulus penahanan dua cadangan minimum, penandaan arsip kadaluwarsa, pemisahan arsip rusak atau bertanggal mendatang. Bukti di evidence/v156-retention.txt.

## T01e · Smart Restore dengan audit ledger V156

Tambahkan preflight file arsip terenkripsi. Audit meliputi koin warisan, EXP, dan koin V156 serta membatasi wallet dan rencana grant ke UID arsip.

Pratinjau tanpa tulis dan proteksi overwrite lulus. Arsip sintetis 11 entri dipulihkan dan direkonsiliasi. Arsip tidak konsisten atau lintas cakupan ditolak. Bukti di evidence/v156-smart-restore.txt.

## T05a · Dua palet V156 dan indikator online

Terapkan Royal Obsidian Gold dan Galactic Sapphire Diamond. Pilihan baru dapat dicadangkan, nilai tema lama tetap tersimpan. Indikator sesi terverifikasi tampil di tengah atas.

Enam layar Chromium lulus warna semantik dan pemeriksaan kontras dasar. Navigasi tema dan Force Update lulus. Bukti di evidence/v156-themes.txt. Build signed dan soak 30 menit pada sumber baru berlangsung melalui workflow.

## T04g · Lima tema slot dan isolasi ledger

Lima tema berbiaya virtual memakai mesin kandidat serta ledger yang sama. Audit menguji grant, return dan spin di emulator.

Kelima tema lulus satu putaran resmi internal per tema, 11 entri direkonsiliasi, 32 akses Firestore langsung ditolak. Bukti di evidence/v156-slot-five.txt.

## T06j · Retensi dan rekonsiliasi ledger lama

Migrasi aset V154 ke V156 diuji lagi dengan dua entri ledger lama dan saldo yang cocok, memakai satu akun sintetis.

UID yang sama membaca pemberian 50, pengembalian 5, saldo 45, profil dan statistik tidak berubah. Bukti di evidence/v156-legacy-ledger.txt.

## T06i · Smoke ketahanan AI dan gerbang biaya

Tambahkan pengukuran siklus AI di Chromium. Kajian Rp0 mencatat batas Spark dan kebutuhan Blaze pada jalur Functions yang ada.

61 detik, 289 papan Extreme, 49 balasan Catur, nol error dan tidak ada papan yatim. Heap dan listener dicatat dua kali. Bukti di evidence/v156-soak-smoke.txt.

## T06h · Pemulihan tautan akun lama V156

Tambahkan skenario akun terverifikasi dengan profil warisan tanpa UID dan tanpa indeks, diuji melalui formulir login V156 dan Rules emulator asli.

Login username memperbaiki UID dan indeks. Nama profil, statistik, saldo lama, dan satu akun tetap terjaga. Bukti di evidence/v156-legacy-link.txt.

## T06g · Retensi akun sintetis V154 ke V156

Pengujian Chromium menukar aset APK pada origin yang sama. Auth dan RTDB Emulator mempertahankan sesi dan mengevaluasi Rules repo.

Akun bertaut mempertahankan UID, profil, indeks, statistik, saldo lama, lima preferensi dan ID perangkat. Jumlah akun tetap satu. Bukti di evidence/v156-account-migration.txt. Changelog kandidat tersedia.

## T06f · Signed V156 dan upgrade V154 lulus

Actions 50338544441 membangun APK dengan signer asli, menyegel kandidat dan menjalankan upgrade V154 ke V156 di AVD offline. Kedua Bingo juga lulus varian SSE.

Package, 113 aset, SHA-256, UID Android, waktu pemasangan, direktori data, suara OFF dan restart lulus. Bukti di evidence/v156-signed-upgrade.txt dan evidence/v156-bingo-sse.txt.

## T06e · Workflow signed privat dan upgrade offline

Runner standar GitHub dibatasi ke branch kandidat. APK ditandatangani dengan konfigurasi signing yang sudah ada, dienkripsi untuk penerima yang sudah ditetapkan, dan diuji di AVD offline.

Struktur YAML dan sintaks keenam langkah shell lulus. Sertifikat pengiriman yang sudah ada berhasil mengenkripsi data sintetis. Status build dan pemasangan native menunggu hasil Actions.

## T06d · Retensi preferensi dari aset APK V154 ke V156

Chromium mengganti aset nyata dari APK V154 ke aset APK V156 debug pada origin yang sama, dengan jaringan eksternal diblokir.

Lima preferensi dan ID perangkat sintetis bertahan. Ekspor V154 dapat dipulihkan. Gerbang tamu tetap terkunci. Bukti di evidence/v156-webview-migration.txt.

## T03k · Pertandingan dan pemulihan dua Bingo di emulator

Dua konteks Chromium per judul memakai token Auth Emulator, RTDB Rules dan sesi room nyata. Pengujian memaksa jalur polling cadangan tanpa SSE.

Bingo 75 lulus pembuatan room, persetujuan, undian, sambung ulang dan pemenang. Bingo Multiplayer lulus Ready, pergantian giliran, sambung ulang dan bukti lima garis. Bukti di evidence/v156-bingo-rooms.txt.

## T06c · Baseline resmi V154 untuk verifikasi upgrade

Pemeriksaan APK memastikan paket asli, sertifikat resmi, versi meningkat dan SHA-256 baseline pin. Baseline resmi V154 terverifikasi.

aapt dan apksigner lulus untuk V154. Kandidat debug V156 ditolak sebagai pasangan upgrade. Bukti di evidence/v156-upgrade-preflight.txt.

## T06b · APK debug V156 terverifikasi

Build Gradle assembleDebug berhasil dari aa14445. aapt dan apksigner memastikan 1.56.0 (15601), paket .test dan sertifikat Android Debug.

113 aset APK cocok byte per byte dengan aset tertanam. SHA-256 dicatat di evidence/v156-debug-apk.txt. Tidak ada uji instalasi, rilis signed atau upgrade.

## T06a · Identitas Android V156 dan Force Update

Konfigurasi Android dan aset tertanam memakai 1.56.0 (15601), dengan package asli untuk rilis dan .test untuk debug. Publikasi tetap false.

Konfigurasi proyek native baru serta kesamaan versi aset lulus. Chromium lulus gerbang versi, penolakan update tak tersedia, konfirmasi admin dan rollback. Percobaan APK debug berhenti pada unduhan Gradle; signed APK dan upgrade belum diuji. Bukti di evidence/v156-build-identity.txt.

## T04f · Penyelesaian slot atomik di emulator

Layanan internal menulis saldo, hasil, ledger dan status Free Spin secara atomik. Rekonsiliasi dibatasi UID dan audit merekonstruksi urutan dari tanda terima.

Firestore Emulator lulus empat retry, dua permintaan berbeda bersamaan, isolasi UID, kontrol jeda, Free Spin tertunda, batas saldo, arsip dan regresi grant/return. Bukti di evidence/v156-slot-settle.txt.

## T04e · Model slot bersama dan RNG kandidat

Simulasi dan mesin internal kini memakai model yang sama. RNG resmi kandidat memakai crypto.randomInt. Batas teoritis per putaran 3.839 koin virtual.

Statistik dasar lima tema dan seluruh hasil Free Spin tereproduksi. Bukti di evidence/v156-slot-model.txt.

## T04d · Simulasi RTP lima slot dengan Free Spin

Kalibrasi ulang model satu payline yang memasukkan hadiah putaran gratis. Tampilkan frekuensi pemicu, kontribusi ke RTP, dan hadiah maksimum teramati.

Lulus lima juta putaran validasi berbiaya virtual, 30.214 putaran gratis diselesaikan, RTP 94,681%–96,758%. Hasil dasar T04b direproduksi persis. Bukti di evidence/v156-slot-math-free.txt.

## T04c · Aturan kandidat Scatter dan Free Spin

Tambahkan transisi internal 3–5 putaran gratis dengan batas lima dan tanpa pemicu ulang. Peluang Scatter dicatat berdasarkan asumsi model T04b.

Lulus 60 kombinasi jumlah Scatter dan sisa putaran, 10 input cacat dan regresi lima bonus. Bukti di evidence/v156-free-spin.txt.

## T03j · Gerbang sesi dan jaringan dua Bingo

Tambahkan cakupan Chromium untuk Bingo 75 dan Bingo Multiplayer pada aset Android. Kedua rute menunggu sesi online dan mode AI ditolak.

Kedua halaman ditolak untuk tamu, dibuka dengan sesi sintetis, dilepas saat koneksi putus, serta tidak terbuka otomatis saat koneksi pulih. Bukti di evidence/v156-bingo-gate.txt.

## T03i · Kunci jalur ranking V155 pada kandidat V156

Menu ranking kandidat tidak lagi membuka jalur backend ranking lama. Cache diperbarui. Room santai yang diterima katalog tetap tersedia.

Build 113 aset dan uji Chromium lulus. Menu ranking tidak meminta konfigurasi lama. Katalog 13 kartu, lima slot terkunci dan room Catur tetap lulus. Bukti di evidence/v156-rank-gate.txt.

## T04b · Uji matematika lima prototipe slot

Simulasi satu payline mencatat RTP, frekuensi hadiah dan bonus per tema. Model dipisah dari kode runtime dan wallet.

Lulus 1,5 juta putaran kalibrasi dan lima juta putaran validasi. RTP sampel 94,676%–96,821%. Bukti di evidence/v156-slot-math.txt.

## T03h · Dua pemain emulator dan penyelesaian EXP V156

Layanan multiplayer internal Catur dan Sambung Kotak menetapkan peserta serta memvalidasi langkah di server. Hasil dan EXP ditulis atomik ke namespace V156.

Emulator Auth/RTDB/Firestore lulus untuk Catur dan 24 langkah Sambung Kotak, sambung ulang, pengulangan permintaan dan isolasi EXP. Regresi ledger EXP lulus. Bukti di evidence/v156-ranked.txt.

## T03g · Pulihkan tingkat dan langkah AI setelah reconnect

Jalankan uji Catur Normal yang benar-benar memutus koneksi peramban. Catat perilaku saat sesi dipulihkan dan pengguna memilih Lanjutkan.

HIJAU tidak ada autoplay. Tingkat Normal dan riwayat dua langkah sama setelah pemulihan. KUNING restart Android, perubahan perangkat dan akun nyata.

## T03f · Enam pertandingan AI V156 mencapai hasil

Jalankan harness pertandingan pada aset kandidat V156. Pertahankan aturan dan sumber acak mesin serta catat jumlah langkah, waktu worker dan penutupan worker.

HIJAU enam pertandingan Extreme selesai, tanpa error halaman atau worker tersisa. Catur p95 279 ms pada host pengujian. Tidak ada peringkat atau EXP resmi.

## T04a · Prototipe mekanisme lima bonus slot

Uji transformasi simbol lima tema secara deterministik dan pertahankan Scatter. Simpan parameter kandidat dan batas integrasi.

HIJAU lima bonus dan delapan penolakan di Node. Tidak ada perubahan wallet, backend aktif, atau tes RTP. Pertandingan AI enam papan masih berjalan terpisah.

## T03e · Empat tingkat AI untuk enam papan

Hubungkan pengaturan tingkat ke worker lokal dan batasi strategi terhadap ruang langkah legal dan informasi yang tersedia. Dadu Ular Tangga tetap sama pada semua tingkat.

HIJAU 24 kombinasi tahap awal, empat balasan bot Catur dan uji langkah legal. KUNING pertandingan lengkap, perangkat fisik serta pemverifikasi resmi.

## T03d · Katalog V156 di UI dan validasi room papan

Gunakan kontrak bersama pada katalog browser dan room papan. Pertahankan judul, kode dan data historis. Tampilkan lima slot V156 terkunci sampai validasi resmi tersedia.

HIJAU build aset dan Chromium lokal. 13 kartu, 6 pilihan papan/AI, tamu ditolak, lima slot terkunci, room Catur berawalan dan numerik diterima. Judul pensiun serta konflik ditolak tanpa penulisan room. KUNING multiplayer nyata dan APK.

## T03c · Keluarkan integrasi Google dari V156

Keluarkan Google Sheets, Apps Script dan jadwal Google dari implementasi serta gerbang rilis aktif. Pertahankan arsip lama di riwayat Git, bukti manual pemilik, Firebase dan backup lokal terenkripsi.

HIJAU pemeriksaan diff dan cakupan. Pengujian Google yang sudah lulus disimpan sebagai riwayat. Tidak ada perubahan runtime atau data eksternal.

## T03b · Kontrak kompatibilitas room V156

Validasi katalog, kode prefiks dan kode historis terhadap judul yang tercatat tanpa memodifikasi data awal. Script ID proyek Google sudah diterima secara privat.

HIJAU judul aktif dan kode lama lulus, judul konflik atau pensiun ditolak. KUNING koneksi Google untuk proyek baru belum tersedia karena runtime browser gagal dan OAuth scope API belum diberikan ke sesi ini.

## T01h · Pemasang Apps Script API dan verifikasi sintetis

Tambah pemasang resmi yang mempertahankan file lain, backup sebelum tulis, pemeriksaan edit bersamaan dan verifikasi read-back. Sediakan sekali jalan untuk uji Google sintetis sebelum trigger dengan retensi penghapusan mati.

HIJAU API dan Apps Script pada simulasi lokal. KUNING akses browser tidak tersedia, Script ID dan persetujuan OAuth proyek belum terverifikasi. Tidak ada unggahan atau trigger Google yang dibuat dari sesi ini.

## T03a · Kontrak katalog 13 judul dan mode

Tentukan ID dan kategori 13 judul. Gunakan kontrak yang sama dalam pemeriksaan EXP dan pertahankan pengenal V155.

HIJAU kontrak 13 judul, 6 AI dengan empat tingkat, 2 Bingo manusia dan 5 tema slot. Regresi EXP 116 kasus sah dan 57 penolakan lulus. KUNING integrasi UI, lintas perangkat dan permainan end-to-end.

## T01g · Operasi backup Sheets sintetis

Perluas adapter yang sudah ada dengan otorisasi operator, setup tabel, antrean manual, pemicu tunggal per jam, pratinjau restore, dan retensi 30 hari opsional.

HIJAU mock Apps Script dan round-trip AES-GCM lokal. Pemilik melaporkan testKoneksi lama berhasil di Google. Fungsi baru belum dieksekusi pada Google.

## T02d · Pembatasan mutasi koin dalam transaksi

Tambahkan kunci UID dan jeda koin global dengan pemeriksaan revisi, replay dan audit admin. Baca pembatasan dalam transaksi yang menulis saldo.

HIJAU Firestore Emulator: kunci per akun, jeda global, penolakan revisi lama dan pembukaan kembali. Grant, pengembalian, replay dan audit snapshot tetap lulus. KUNING kontrol UI dan akun lintas layanan.

## T02c · Rekonsiliasi saldo dan audit koin V156

Audit snapshot ledger terhadap batch, tanda terima, audit dan saldo. Rekaman preview belum terkonfirmasi tidak diberi entri.

HIJAU dua wallet dan tiga entri pada Firestore Emulator cocok. Tujuh snapshot yang diubah ditolak. Regresi batch dan pengembalian terdampak tetap lulus.

## T02b · Pengembalian koin dan rekonsiliasi permintaan

Tambahkan pengembalian dari sesi pemilik ke operator yang ditetapkan server. Catat pengurangan saldo, tanda terima dan audit dalam satu transaksi, tanpa kredit antarpemain.

HIJAU empat replay pengembalian identik, empat penolakan, satu debit dan satu audit. Regresi preview batch terdampak tetap lulus di Firestore Emulator. KUNING UI, integrasi jalur tepercaya dan penerapan pembatasan akun.

## T02a · Preview dan konfirmasi koin admin

Tambah preview batch dari username terverifikasi, saldo V156 dan tenggat. Konfirmasi ulang mengecek operator, penerima dan saldo sebelum menulis ledger dan audit atomik.

HIJAU Firestore Emulator: preview tanpa mutasi saldo, empat konfirmasi serentak satu hasil, delapan penolakan. Saldo V155 tetap terpisah. KUNING UI, endpoint, pembatasan akun lintas layanan dan biaya aktual.

## T01f · Adapter arsip sintetis untuk Sheets

Simpan, pratinjau dan ekspor arsip sintetis dalam blok sel yang diverifikasi. Lindungi penulisan dengan kunci dokumen dan ulangi ID identik tanpa duplikasi.

HIJAU pengujian dengan tiruan Apps Script: dua sel, replay, round-trip terenkripsi, lima penolakan dan pelepasan kunci. KUNING eksekusi Google, biaya aktual, penjadwalan dan retensi.

## T01e · Sesi terverifikasi dan audit arsip lintas ledger

Tambahkan gerbang sesi kandidat yang membaca status Firebase terbaru, profil UID dan hak admin. Rekonsiliasi arsip EXP V156 dan koin warisan V155 tanpa menggabungkan saldo.

HIJAU Auth dan RTDB Emulator: lima konteks sah, 12 penolakan, dan login ulang setelah pencabutan. Audit arsip sintetis: tujuh ketidakkonsistenan terdeteksi. Tidak ada deployment atau akses akun nyata.

## T01d · Rekonsiliasi snapshot EXP dan aturan akses

Audit hasil resmi, tanda terima, peserta, urutan dan saldo sebelum restore. Uji empat konteks klien pada Rules Firestore kandidat.

HIJAU snapshot terenkripsi lolos rekonsiliasi, enam perubahan ditolak, 32 percobaan akses klien ditolak, replay dan overflow tetap lulus. KUNING cadangan lintas akun, Sheets, Apps Script dan jadwal belum diuji.

## T01c · Pratinjau dan pemulihan berkas cadangan sintetis

Terapkan format terenkripsi dan tiga perintah lokal untuk membuat, memeriksa dan memulihkan arsip. Gunakan tujuan baru berizin terbatas. Kontrak tetap memisahkan cadangan dari Firebase.

HIJAU byte pulih identik, pratinjau tanpa penulisan, izin 0600, penolakan overwrite dan header rusak. KUNING arsip lintas koleksi, adapter Sheets, jadwal dan validasi Rp0.

## T01b · Ledger EXP atomik dan enkripsi cadangan

Tambahkan settlement internal dari hasil resmi, bukti pemrosesan per ID dan ledger peserta. Tambahkan enkripsi dan validasi cadangan sintetis. Tidak ada endpoint publik, koneksi Sheets atau perubahan produksi.

HIJAU Firestore Emulator terisolasi. Empat replay konsisten, rollback overflow, delapan kasus tidak sah, isolasi data V155 berdasarkan jalur. Cadangan sintetis dipulihkan setelah verifikasi tag, hash dan sumber. KUNING pemverifikasi pertandingan V156, integrasi backup, jadwal dan kuota.

## T01a · Aturan EXP dan jenjang

Terapkan perhitungan EXP dalam unit seperempat poin dan batas jenjang. Pertahankan pengecekan judul, mode, tingkat dan hasil. Belum ada endpoint, penulisan saldo EXP atau perubahan aset APK.

HIJAU 116 kombinasi sah, 57 penolakan, seluruh 100 level dan tujuh level tidak valid. KUNING transaksi resmi, duplikasi hasil, impor nilai lama dan kurva level.

## T00 · Bekukan basis dan petakan 150 poin

Cabangkan V156 dari M44. Arsipkan bukti SHA, durasi Android dan Chromium terbaru. Simpan master, status per poin dan kontrak awal data.

HIJAU dua SHA-256 ZIP GitHub, kedua SHA APK V155, 10.805 detik Android dan 10.833 detik Chromium. KUNING HP fisik, biaya, migrasi gabungan dan backend V156.

## T00 · Bekukan basis dan petakan 150 poin

Cabangkan V156 dari M44. Arsipkan bukti SHA, durasi Android dan Chromium terbaru. Simpan master, status per poin dan kontrak awal data.

HIJAU dua SHA-256 ZIP GitHub, kedua SHA APK V155, 10.805 detik Android dan 10.833 detik Chromium. KUNING uji HP fisik, RPM biaya, migrasi gabungan dan backend V156.

Lihat V156-TRANSITION.md dan V156-SPEC.md.
