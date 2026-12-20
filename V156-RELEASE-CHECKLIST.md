# Gerbang rilis V156

Pemeriksaan V156 berlaku untuk branch kandidat ini. Google Sheets, Apps Script dan trigger Google tidak termasuk syarat rilis.

- [x] Basis V155 dan bukti tersimpan
- [ ] 13 game end-to-end; enam AI; Bingo tanpa bot
  - Bingo 75 dan Bingo Multiplayer selesai dan tersambung kembali melalui polling serta SSE di Firebase Emulator. Enam papan mencapai hasil akhir pada jalur santai dua sesi Chromium. [Enam papan](evidence/v156-board-rooms.txt) [Polling](evidence/v156-bingo-rooms.txt) · [SSE](evidence/v156-bingo-sse.txt)
- [ ] Lima slot simulasi dan paytable transparan
  - Lima tema lulus putaran, pengulangan ID, pemulihan tanda terima dan rekonsiliasi ledger lewat HTTP demo. Integrasi APK dengan backend tepercaya dan gameplay slot Android masih terbuka. [Bukti lima tema](evidence/v156-demo-slot-coalesced.txt)
- [ ] Auth, Rules, ledger, EXP, anti-duplikasi, backend tepercaya
- [ ] Backup lokal terenkripsi, restore terisolasi dan retensi
  - Staging di Firestore Emulator, pemeriksaan ulang, retry dan penolakan arsip cacat lulus. Status Free Spin dan carry dalam arsip cocok dengan tanda terima lima tema. [Bukti audit status](evidence/v156-slot-state-archive.txt) Pemulihan ke koleksi resmi dan jadwal otomatis masih terbuka. [Bukti staging](evidence/v156-demo-restore.txt)
- [ ] Dua tema seluruh layar, kontras dan aksesibilitas
  - Dua palet tersedia. Warna semantik, pilihan tema dan indikator online lulus di enam layar Chromium. Keyboard membuka login dan memfokuskan username. Dialog dan lima tombol navigasi muat pada empat viewport Chromium. Seluruh state kontras, pengaturan ukuran font Android dan TalkBack masih terbuka. [Bukti tema](evidence/v156-themes.txt) · [Bukti layout](evidence/v156-responsive.txt)
- [ ] Recovery AI/multiplayer/transaksi
  - Catur Normal pulih di Chromium. Hasil dan EXP Catur serta Sambung Kotak lulus pada layanan internal emulator. Uji pemulihan Android dan endpoint aktif masih terbuka.
  - Implementasi Worker lokal pada `hermes-v156-worker-fix` lulus protokol Node dan uji delapan langkah berurutan pada sumber/bundel; belum diuji di Android. Jangan tutup gate sebelum probe API 36/WebView lulus.
  - Workflow probe mengizinkan branch fix dengan runner debug terisolasi dan tanpa upload artifact di branch itu; run belum dijalankan. [Langkah berikut](V156-NEXT.md)
- [ ] Admin dan fitur sosial
- [ ] FPS stabil, RAM, baterai, jaringan, soak
  - Soak Chromium 30 menit lulus pada sumber APK signed terbaru. API 36 dengan SWANGLE membuka Ludo dan Catur tanpa catatan crash/ANR pada probe. Balasan Catur melewati batas waktu sebelum sampel frame terkumpul. FPS Android, soak Android dan HP fisik masih terbuka. [Bukti Android](evidence/v156-native-orientation.txt) [Bukti soak](evidence/v156-soak-30m.txt)
- [ ] Spark Rp0 dan kuota seluruh layanan
  - Firebase mendokumentasikan batas 100 koneksi RTDB serentak di Spark dan Blaze untuk deployment Cloud Functions. Perhitungan akses transaksi dan gerbang backend dicatat di [kajian Rp0](V156-COST.md).
- [ ] HP fisik, rotasi, touch, haptic, reconnect
  - AVD debug memverifikasi katalog 13 judul, gerbang tamu dan rotasi landscape–portrait dengan screenshot. Sesi sintetis dan pemilih AI dalam mode Eco lulus. Pengukuran permainan AI masih terbuka. [Bukti Android](evidence/v156-native-orientation.txt)
- [ ] APK signed, SHA-256, upgrade V154/V155 yang relevan, data utuh
  - APK signed terbaru dan upgrade offline V154 lulus. UID akun sintetis dan ledger lama lulus untuk V154 dan V155 di Chromium dengan Firebase Emulator. Uji APK signed dari V155 dan verifikasi data pada HP fisik masih terbuka. [Bukti V155](evidence/v156-v155-account-migration.txt) [Bukti signed](evidence/v156-signed-upgrade-latest.txt)
- [ ] Privasi, klasifikasi dan distribusi
- [ ] Persetujuan eksplisit pemilik sebelum produksi/rilis

### Tinjauan distribusi kandidat

Pengisian kuesioner rating konten Google Play harus mengungkap simulasi slot apabila fitur itu disertakan dalam paket distribusi. Klasifikasi akhir bergantung pada jawaban dan otoritas rating untuk wilayah distribusi. [Kuesioner rating dan panduan klasifikasi](https://support.google.com/googleplay/android-developer/answer/9859655?hl=en)

Kandidat dirancang tanpa pembelian, jual beli, transfer antarpemain atau penarikan koin simulasi. Larangan publikasi menunggu verifikasi seluruh alur dan persetujuan pemilik. Kebijakan Google Play tentang iklan perjudian menetapkan batasan tambahan untuk aplikasi dengan simulasi kasino. Pemeriksaan wilayah, kelayakan kanal distribusi dan rating resmi masih terbuka. [Kebijakan permainan uang asli dan iklan perjudian](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en)
