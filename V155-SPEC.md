# XMS Bingo V155 — Ultimate Luxury Gaming Edition

## Status setelah 09g · Menunggu naskah lengkap MASTER REVISI XMS BINGO V155

Pemilik menghentikan spesifikasi lama. MASTER REVISI terbaru menjadi acuan utama dan menggantikan ketentuan lama yang bertentangan. Ringkasan yang diterima di bawah ini belum memuat naskah lengkap. Baca naskah lengkap sebelum melanjutkan implementasi.

- Lanjutkan dari 09g, pertahankan hasil relevan dan seluruh 26 judul. Identitas tetap V155, versi 1.55.0, kode 15501, paket io.github.xionmansit.twa.
- Ganti lima Arcade Spin Puzzle dengan Slot Spin online menggunakan koin simulasi gratis. Hapus Mode Offline dan Mode Latihan. Semua permainan memerlukan login dan koneksi online.
- Implementasikan Mode AI Extreme. Selesaikan landscape dan fullscreen.
- Audit ulang bagian terdampak, perbarui dokumentasi progres, lalu uji ulang dan bangun ulang APK sesudah perubahan selesai. Tahan tahap 10 hingga seluruh spesifikasi baru terpenuhi.
- Pertahankan target Rp0 dan cabang v155-ultimate-luxury-candidate. Tanpa persetujuan pemilik, dilarang merge ke main, mengubah Firebase produksi atau memublikasikan APK.

## Arsip spesifikasi sebelum revisi · Berlaku hanya sepanjang konsisten dengan arahan terbaru

Kerjakan pengembangan XMS Bingo V155 berdasarkan V154 terbaru pada repositori GitHub XionManSit/xms-bingo-android.

Gunakan branch v155-ultimate-luxury-candidate. Jangan mengganggu branch main, aplikasi produksi dan data pemain.

## A. Pengembangan wajib

1. Tambahkan lima permainan simulasi slot dengan identitas orisinal: Golden Fortune, Double Prosperity, Fortune Dragon, Pharaoh Treasure dan Mega Fortune.
2. Target total 26 game.
3. Gameplay putar simbol bergaya HDI tanpa menyalin aset, merek atau source code HDI.
4. Grafis dan simbol premium 3D.
5. Animasi sinematik.
6. Papan permainan besar dengan mode landscape layar penuh.
7. RTP dan RNG transparan, konsisten dan adil.
8. Saldo awal koin slot akun baru 0.
9. Penerbitan dan distribusi koin khusus admin.
10. Pemain dapat mengembalikan poin virtual kepada admin.
11. Redesign profil pemain agar simpel dan modern.
12. Chat global di halaman utama setelah login.
13. Redesign lobby gaming premium.
14. Dynamic Lighting dan Particle Effects.
15. Parallax Background.
16. Haptic Feedback.
17. Adaptive Graphics dan FPS.
18. Immersive Mode.
19. Spatial Audio.
20. Avatar dan bingkai animasi.
21. Kartu profil digital dan QR ID.
22. Statistik dan pencapaian pemain.
23. Dashboard admin profesional.
24. Coin Ledger dan RTP Monitor.
25. Security Alert dan Audit Trail.
26. Remote Config.
27. Smart Cache dan Lazy Loading.
28. Smart Reconnect.
29. Seluruh aset gambar, suara dan animasi tersimpan lokal.
30. Keamanan akun, saldo dan Firebase Rules.
31. Optimasi RAM, baterai dan kuota.
32. Aksesibilitas dan mode latihan gratis.
33. Kompatibilitas APK Android.
34. Pengujian regresi seluruh game.
35. Audit tombol seluruh halaman.
36. Hapus tombol duplikat yang tidak diperlukan.
37. Gabungkan menu dengan fungsi sama.
38. Lima navigasi utama: Beranda, Game, Chat, Ranking dan Profil.
39. Smart Navigation.
40. Anti Double Click.
41. Unified Dialog.
42. Design System terpusat.
43. Responsive Safe Area.
44. Empty State modern.
45. Error State informatif.
46. Loading Skeleton.
47. Penyederhanaan kontrol permainan.
48. Audit navigasi kembali Android.
49. UI Regression Test.
50. Pengujian fungsi seluruh tombol.

## B. Standar visual

Terapkan desain visual mewah, modern dan rapi langsung pada seluruh halaman dan papan permainan, bukan hanya mengganti tema atau gambar sampul.

Gunakan aset orisinal WebP, SVG, sprite atlas dan animasi lokal. Optimalkan Canvas, CSS GPU Animation dan Web Audio API.

Sediakan mode grafis Hemat, Standar, Premium dan Otomatis. Hentikan animasi saat aplikasi berada di latar belakang.

Jangan menggunakan Firebase Storage, streaming video atau CDN eksternal untuk aset visual.

## C. Aturan permainan dan koin

Permainan baru hanya berupa simulasi hiburan tanpa nilai ekonomi.

Sediakan papan 5×3, 5×4 atau 6×5 sesuai desain. Kontrol Spin, Bet virtual, informasi aturan, Wild, Scatter, Free Spin, Multiplier dan bonus simulasi.

RTP ditentukan secara transparan dan berlaku sama bagi seluruh akun. Jangan memanipulasi kemenangan atau kekalahan berdasarkan akun, saldo maupun riwayat pemain.

Jangan menentukan nominal RTP dan Bet final tanpa persetujuan pemilik.

Saldo koin slot terpisah dari saldo 21 game lama.

Akun baru tidak mendapatkan koin slot otomatis. Tidak ada bonus pendaftaran atau bonus login koin slot.

Admin dapat memberikan poin secara individual dan massal dengan nominal berbeda.

Pemain hanya dapat mengembalikan poin kepada admin. Tidak ada transfer antarpemain, saldo negatif, jual beli, deposit, withdraw atau penukaran poin dengan uang maupun barang.

Gunakan transaksi atomik, UID Firebase, perlindungan transaksi ganda dan riwayat audit.

Audit legalitas Indonesia serta kebijakan Google Play sebelum mengimplementasikan atau mempublikasikan mekanisme simulasi slot. Jika tidak memenuhi ketentuan, gunakan alternatif arcade putar simbol tanpa taruhan saldo dan laporkan alasannya.

Jangan mengklaim keamanan server-authoritative apabila arsitektur Firebase Spark belum mampu menjaminnya.

## D. Dashboard admin

Sediakan pengelolaan pemain, distribusi poin individual dan massal, pengembalian poin, riwayat transaksi, statistik permainan, RTP Monitor, moderasi chat, pengumuman, keamanan, pemeliharaan dan audit aktivitas.

Jangan menyediakan kontrol untuk menentukan kemenangan atau kekalahan pemain tertentu.

## E. Ketentuan yang wajib dipertahankan

- Seluruh fitur V154.
- Seluruh 21 game lama.
- Akun, saldo dan data pemain lama.
- Logo asli.
- Lima tema.
- Satu tata letak kartu bawah.
- Indikator online tengah atas.
- Kode room unik setiap game.
- Kompatibilitas package io.github.xionmansit.twa.
- Firebase Spark gratis.
- Target biaya Rp0.
- Kompatibilitas upgrade APK tanpa kehilangan data.

## F. Mode hemat penggunaan Codex

Jangan membaca ulang seluruh repositori pada setiap tahapan.

Audit awal satu kali, kemudian gunakan pemeriksaan berdasarkan perubahan kode dan dependensi terkait.

Gunakan kembali komponen, aset dan fungsi V154 yang masih layak.

Kerjakan secara bertahap berdasarkan prioritas dan dependensi. Gabungkan perubahan terkait agar tidak melakukan build dan pengujian berulang yang tidak diperlukan.

Gunakan pengujian browser, unit test dan Firebase Emulator untuk pemeriksaan rutin.

Gunakan Android Emulator dan pengujian APK bertanda tangan pada tahap final atau ketika perubahan native benar-benar memerlukannya.

Jangan menggunakan layanan berbayar atau melampaui kuota gratis GitHub Actions.

## G. Checkpoint permanen

Buat atau perbarui file berikut:

AGENTS.md
V155-SPEC.md
V155-PROGRESS.md
V155-TEST-REPORT.md
V155-NEXT.md
V155-RELEASE-CHECKLIST.md

Simpan seluruh spesifikasi ini dalam V155-SPEC.md.

V155-PROGRESS.md wajib mencatat:

- Commit terakhir.
- Tahapan selesai.
- Tahapan belum selesai.
- File yang diubah.
- Bug yang ditemukan.
- Hasil pengujian nyata.
- Penghambat rilis.

V155-NEXT.md wajib berisi langkah berikutnya yang spesifik.

Setelah menyelesaikan setiap kelompok pekerjaan, lakukan pengujian terkait, commit dan push ke branch kandidat.

Jangan menunggu seluruh V155 selesai untuk menyimpan progres.

Jika pekerjaan terhenti atau limit habis, sesi berikutnya wajib membaca dokumen checkpoint dan melanjutkan dari commit terakhir. Jangan mengulang fitur dan pengujian yang masih valid.

Jika pengujian gagal, identifikasi penyebab, perbaiki kode dan uji ulang selama akses serta kuota memungkinkan.

Jangan melaporkan pekerjaan selesai tanpa bukti.

## H. Urutan pengerjaan

Tahap 1: Audit V154, legalitas, arsitektur dan checkpoint.
Tahap 2: Design System, navigasi dan pembersihan UI.
Tahap 3: Profil, chat global dan dashboard admin.
Tahap 4: Sistem poin virtual dan Firebase Rules.
Tahap 5: Lima game simulasi sesuai hasil pemeriksaan legalitas.
Tahap 6: Aset premium dan animasi lokal.
Tahap 7: Optimasi performa dan keamanan.
Tahap 8: Pengujian regresi seluruh game dan tombol.
Tahap 9: Pengujian Android dan upgrade V154 ke V155.
Tahap 10: Final Release Candidate dan paket rilis.

## I. Hasil akhir

Siapkan:

- ZIP source code lengkap.
- ZIP Web Spark.
- APK kandidat Android.
- Firebase Rules terbaru.
- Screenshot seluruh game dan halaman.
- Laporan pengujian keamanan.
- Laporan performa.
- Laporan upgrade V154 ke V155.
- Checklist kelayakan rilis.

Kerjakan sampai kandidat rilis benar-benar terverifikasi, bukan sekadar membuat laporan atau rencana.

Jangan deploy Firebase produksi, merge ke main atau publikasikan APK sebelum mendapat persetujuan pemilik.

Mulai dengan memeriksa checkpoint yang tersedia. Jika belum ada, buat checkpoint awal, commit dan push, kemudian lanjutkan pengerjaan.
