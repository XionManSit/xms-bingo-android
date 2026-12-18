# V155 · Pengukuran performa

## Arsip 09g · sebelum master revisi

Pengujian `tools/v155-shell.cjs` pada Chromium 156.0.8078.79 headless, konten tertanam, viewport 844 × 390, mode Standar. Pengujian memutar satu kolom delapan kali di masing-masing lima papan. Sampel selama 7,265 detik, jeda antarketukan 155 ms.

| Metrik | Jumlah | Median | P95 |
|---|---:|---:|---:|
| Buka papan sampai atlas terurai dan dua frame berikutnya | 5 | 54,8 ms | 63,6 ms |
| Pemrosesan klik sinkron | 40 | 4,7 ms | 11,1 ms |
| Selang frame tampilan | 379 | 16,7 ms | 16,7 ms |

Tidak ada elemen dialog permainan atau kanvas di dalamnya yang tertinggal setelah penutupan. Nilai klik hanya mengukur pemanggilan fungsi hingga kembali. Interval frame mencakup jeda antarketukan. Hasil desktop dengan sampel kecil tidak memprediksi FPS, penggunaan RAM, baterai, panas atau waktu respons sentuhan pada HP.

## Ukuran dan akses data

| Komponen | Ukuran sebelum kompresi ZIP |
|---|---:|
| Web Spark V154, 75 berkas | 5.066.621 byte |
| Web Spark V155, 97 berkas | 5.628.814 byte |
| Kenaikan Web Spark | 562.193 byte atau sekitar 11,1% |
| Lima atlas, lima panorama dan lima sampul WebP | 512.538 byte |

- Semua grafis arcade ikut dalam cache aplikasi dan paket Android. Uji migrasi Spark memuat 15 gambar arcade dan 21 sampul lama saat offline. Web memerlukan pemasangan cache pertama. SDK Firebase juga dibundel dalam ZIP Web Spark.
- Aset katalog memakai pemuatan gambar sesuai kebutuhan. Suara sintetis diproses lokal. Partikel berjalan singkat, konteks audio dan animasi arcade dihentikan saat halaman tersembunyi. Pilihan kualitas mencakup Hemat, Standar, Premium dan Otomatis. Mode pengurangan gerakan dan Hemat diuji untuk efek kemenangan.
- Pembacaan konfigurasi antarmuka digabung selama 15 detik per UID. Uji empat sinyal online menghasilkan satu pembacaan chat, draf tetap, tanpa pengiriman berulang. Chat dan ranking masih membutuhkan jaringan.
- Tidak ada layanan berbayar yang diaktifkan. Pengujian browser dan Firebase menggunakan data lokal. Eksekusi GitHub memakai runner Linux standar repositori publik. Penggunaan kuota Firebase Spark oleh pemain nyata bergantung pada lalu lintas setelah rilis.

## Revisi · Chromium 156.0.8078.79
tools/v155-shell.cjs mengukur 40 spin tiruan yang benar-benar diterima handler. Pengecekan penghitung diperlukan karena sebagian klik berjarak 155 ms dibuang debounce. Jarak sampel baru 365 ms, 844×390, Medium. Durasi 15462 ms.

| Metrik | Sampel | Median ms | P95 ms |
|---|---:|---:|---:|
| Buka atlas dan dua frame | 5 | 30,7 | 42,7 |
| Dispatch sinkron | 40 | 1,7 | 7,0 |
| Interval requestAnimationFrame | 874 | 16,7 | 16,8 |

Nol dialog game atau kanvas tersisa. Tidak mengukur respons cloud atau FPS GPU perangkat. Beban permainan dan jeda klik berbeda dari 09g sehingga tidak ada klaim percepatan.

## Permintaan backend
Satu spin sukses pada jalur normal tanpa retry menggunakan satu POST klien, transaksi batas per UID (1 baca, 1 tulis), transaksi Firestore (3 baca, 3 tulis), pemeriksaan Auth dan 6 pembacaan RTDB kecil untuk admin, indeks, blokir, dua profil dan jeda. Untuk 100 pemain × 20 spin/hari, perkiraan bawah 2.000 POST, 8.000 read dan 8.000 write Firestore serta 12.000 read RTDB. Belum termasuk buka dompet, sesi, log, retry, jaringan atau biaya komputasi. Biaya tidak dapat dipastikan tanpa region, tier, ukuran unduhan RTDB dan tarif aktual. 09g tidak mempunyai spin resmi untuk pembanding.

## R26 · Soak Node terisolasi
tools/v155-soak.cjs 30 pada fac5e35 (algoritma Reversi dan penilaian simbol). Durasi proses terukur 1.800 detik. Dari 1.797 langkah, 29 ronde Reversi selesai dan 179.700 susunan simbol sintetis diperiksa. RSS rata-rata 67.075.191 byte, puncak 115.216.384 byte. Rata-rata kumulatif meningkat dari 45.918.276 byte pada menit pertama. Waktu pencarian maksimum 107 ms pada anggaran 30 ms. CPU proses 50,72 detik user dan 1,03 detik system. Kode keluar 0. Data di evidence/v155-soak-30m.jsonl. Belum dapat menyimpulkan kebocoran atau stabilitas. Profil heap dan RSS terpisah diperlukan. Tidak menjalankan Android, rendering, audio atau jaringan dalam sampel ini. Durasi 1, 3 dan 24 jam belum diuji.

## Pengulangan 4af886f
Chromium, mode dan interval sama dengan sampel revisi di atas. Pengujian berbarengan dengan eksekusi emulator di mesin yang sama. Dalam 15.892 ms tercatat 40 spin, 778 interval frame, median 16,7 ms dan P95 33,4 ms. Median dan P95 waktu atlas 54,7 dan 72,7 ms. Dispatch 2,9 dan 44,2 ms. Tidak ada dialog game atau canvas tersisa. Variasi ini tidak cukup untuk menyatakan 60 FPS stabil.

node --expose-gc tools/v155-heap.cjs pada revisi 4af886f menjalankan 6 batch × 120 langkah. Heap Node setelah GC dari 5.294.912 ke 5.364.104 byte. RSS dari 61.358.080 ke 78.880.768 byte. Pengujian singkat 19,3 detik ini memisahkan heap JS dari memori proses, belum menyingkirkan risiko kebocoran. Lihat evidence/v155-heap.jsonl. GC paksa hanya di skrip uji.

## M04 · Layar baru dengan API sintetis

Pada Chromium 156 di desktop, interval requestAnimationFrame untuk 40 spin sintetis pada 844 × 390 selama 15,483 detik memiliki median dan P95 16,7 ms. Median waktu buka atlas dan dua frame 40,9 ms, P95 58,8 ms. Tidak ada papan atau canvas tertinggal. Bukti di evidence/v155-m04.txt. Angka ini mencakup jeda ketukan, tidak menjamin FPS Android, baterai atau keluaran speaker.

## M10 · Android dan Chromium

Android Emulator API 35, Mesa Lavapipe, keseluruhan aktivitas termasuk peluncuran, pergantian orientasi dan tangkapan. Dari 1237 frame, 631 janky (51,01%). p50 32 ms, p95 300 ms. Satu sampel proses aplikasi mencatat PSS 109529 KiB dan RSS 266124 KiB. Perlu profil per layar dan perangkat fisik, angka ini belum memenuhi bukti performa. Chromium terpisah memakai 40 spin sintetis dan 40 ketuk ganda. 1216 interval RAF, median dan p95 16,7 ms, klik median 2 ms dan p95 8,1 ms. Papan tersisa nol. Angka desktop tidak mewakili perangkat Android.

## M12 · muatan layanan akun

Beban yang sama di Chromium mencakup saldo nol, alokasi server, lima spin berhasil, pemutusan respons Golden, reload, riwayat dan pengembalian. Angka berikut mengukur permintaan POST browser ke handler lokal setelah perbaikan sesi, tanpa panggilan pengamat admin, autentikasi, header atau lalu lintas internal layanan. Sampel tunggal per versi dan RNG berubah.

| Versi | Permintaan | Body dua arah | Median | P95 |
|---|---:|---:|---:|---:|
| Riwayat 30 entri per buka | 20 | 22.807 B | 77 ms | 128 ms |
| Referensi hasil per judul | 20 | 14.372 B | 71 ms | 90 ms |

Selisih 37,0% pada sampel ini. Jika ada 1.000 sesi serupa sehari, estimasi 20.000 permintaan dan 14,37 MB payload. Tujuh pembukaan pada profil yang sudah memiliki 30 entri dan indeks lengkap memerlukan maksimal 14 bacaan dokumen untuk saldo dan hasil, sebelumnya 217. Fungsi rate limit, verifikasi identitas, transaksi, retry dan pengamat admin menambah beban tersendiri. Tidak ada listener baru. Biaya uji emulator Rp0. Tanpa penetapan region, kuota dan izin penagihan belum ada estimasi tagihan riil yang dapat diandalkan.

## M14 · adaptasi dan biaya

XmsNative menyediakan empat indikator boolean untuk hemat daya, panas, baterai rendah dan perangkat RAM rendah. Tanpa nomor perangkat. Saat slot aktif periksa sekali saat buka dan maksimal sekali per 30 detik pada putaran. Mode Auto menurunkan efek sesudah dua sampel lambat dan baru menaikkan setelah lima sampel cepat serta jeda minimal 30 detik. Tiap sampel berhenti sesudah 24 interval atau 1,1 detik. Perangkat dengan hemat daya atau panas memprioritaskan efek ringan. Low mengelompokkan animasi per kolom. Kualitas sedang membatasi jumlah efek, resolusi partikel dan bayangan. Ranking tab meminta maksimal 50 baris terindeks menang. Tidak ada perubahan Rules.

Chromium 40 putaran dengan pemeriksaan ketuk ganda, 1225 interval, median dan p95 16,7 ms, dispatch median 1,6 ms dan p95 6,1 ms. Pengukuran ini terpisah dari Android. Periksa run penanda M14 untuk sampel frame WebView tanpa rotasi dan tangkapan layar.

## M14 · Android terisolasi

[Run 50154845988](https://github.com/XionManSit/xms-bingo-android/actions/runs/50154845988) berhasil. SHA arsip dan hasil mentah di evidence/v155-m14.txt. Layar 640 × 320, kelima reel utuh. Kembali ke potret, 21 lobi, 18 halaman AI, dua giliran worker, putus sambung dan larangan Auto Spin sesudah reconnect diperiksa.

Empat putaran sintetik per sampel, p50 16,7 ms, p95 16,8 ms di kedua mode. Low mencapai 58 callback per detik dan Auto 57 saat memilih Low. Pengukuran requestAnimationFrame tidak menjamin gambar tersaji pada layar dengan laju yang sama. Pengukuran gfxinfo menyeluruh mencatat 678 dari 1.630 frame terlambat (41,60 persen), p95 150 ms, PSS akhir 118.976 KiB. M10 mencatat 51,01 persen dan p95 300 ms dengan beban berbeda. Belum ada bukti perbaikan setara atau kelulusan 30 FPS pada perangkat rendah.

## M18 · R22 setelah 389e265

Sinkronisasi sampai 0b1aee2 memuat 10 commit baru. Uji pertama menemukan satu nada saat mute. Ketukan di papan memulai musik beranda lewat listener pointerdown di root. Saat dibuka, papan sekarang menghentikan musik beranda dan menyembunyikan iframe katalog. Saat keluar, musik dilanjutkan hanya bila sebelumnya aktif dan sesi masih sah. Hentikan juga nada yang masih terjadwal ketika konteks ditutup.

Hasil ulang Chromium di evidence/v155-m18.txt. Tiga putaran memakai 30 osilator, 30 gain dan 6 panner dengan nol koneksi tersisa setelah selesai. Sesudah musik, mute dan keluar, dua konteks tertutup dan nol node tertunda. Lima dunia dua arah dan pengaturan mute lulus. Sampel desktop 40 spin menghasilkan 1.194 interval, p50 16,7 ms dan p95 16,8 ms. Bukti Android M14 masih berlaku sebagai pembanding. Sampel tambahan gfxinfo Android sekarang memakai selisih penghitung sebelum dan sesudah putaran tanpa menghapus pengukuran keseluruhan.

Soak dengan kode 3dd82c2 dari sesi awal menyelesaikan 1 dan 3 jam. Mesin lama belum mencakup 10 item. Uji terpisah kode 0b1aee2 berjalan lokal dengan RNG baru di lima judul dan Reversi. Periksa status complete pada log masing-masing sebelum memberikan penilaian. CPU, RSS dan heap Node tidak mewakili WebView.

## M23 · hasil 60 menit dan perangkat M19

[Log Node](evidence/v155-soak-60m.jsonl) berisi 60 sampel berurutan dalam 3.600 detik. Mesin yang diuji tidak berubah antara M17 dan M22. Sebanyak 3.595 keputusan Reversi menyelesaikan 60 laga. RNG melakukan 71.900 undian per judul, 359.500 total. Pencarian terlama 107 ms. RSS rerata 95.699.906 byte, puncak 115.933.184 byte. Waktu CPU pengguna 97,2 detik dan sistem 1,44 detik. RSS naik lalu mendatar pada sampel akhir. Ini belum membuktikan bebas kebocoran memori. Sesi terpisah tiga jam sedang diukur. Pengukuran Node tidak mencakup WebView, radio atau daya.

[Android M19](evidence/v155-m23.txt) mencatat 694/1.750 frame terlambat, p95 150 ms dan PSS akhir 110.252 KiB. Low 12/44 dan Auto 12/42 frame Android terlambat selama sampel putaran. RAF 60 dan 59 Hz hanya mengukur callback JS. Nilai ini tidak cukup untuk meluluskan target perangkat.

## M25 · beban grafis reel

Satu ResizeObserver menghitung ukuran sel dan atlas bersamaan. Tidak ada alokasi konteks Canvas 2D untuk partikel yang dimatikan sejak awal. Low memakai transform kolom selama 490 ms, tanpa animasi penyelesaian terpisah atau pergantian opacity reel. Saat jawaban lebih lambat, status Memutar dan kunci tombol tetap berlaku hingga respons atau timeout. Medium menganimasikan kolom bersama. Ultra mempertahankan animasi per simbol. Hindari menulis ulang label dan saldo yang tetap sama.

Uji pertama menghitung jumlah pemanggilan Element.animate di Medium sehingga gagal ketika enam kolom menggantikan 30 animasi Mega. Tes baru menghitung elemen yang benar-benar dicakup, memeriksa setiap kolom dan semua petak di Medium, dan mempertahankan batas satu animasi per petak di Ultra. Uji audio terpisah memeriksa mute dan pembersihan node. Keluaran JS 40 putaran dibandingkan sampel M18 tidak menunjukkan perbaikan p95 yang terukur. P95 klik sampel ini 12,9 ms.

Skrip Android mengukur selisih penghitung HWUI dan menambahkan distribusi durasi dari IntendedVsync sampai FrameCompleted untuk rekaman baru yang tersedia di buffer framestats. SwapBuffers hingga GpuCompleted juga dicatat bila valid. Interval ini juga meliputi antrean. Frame yang tertimpa di buffer tidak diperkirakan. Pertahankan pengukuran keseluruhan dan p95, termasuk navigasi dan rotasi.

## M28 · pengukuran Android M26

[Run 50206968955](https://github.com/XionManSit/xms-bingo-android/actions/runs/50206968955) lulus pemeriksaan fungsional. Metrik keseluruhan 684/1.641 frame terlambat (41,68 persen), p95 150 ms, PSS akhir 105.718 KiB. Angka terlambat absolut lebih kecil dibanding M19, persentase lebih tinggi. Belum ada perbaikan p95. Gfxinfo mencatat 672 kejadian lambat pada penerbitan perintah gambar selama keseluruhan skenario.

Dalam dua sampel masing-masing empat spin, Low dan Auto sama-sama menghasilkan 60 callback per detik. HWUI hanya mencatat delapan frame per sampel dan semuanya ditandai terlambat, p95 34,44 dan 33,48 ms. Selisih ini memerlukan pengukuran tampilan di kompositor dan HP fisik. Jangan menganggap frekuensi callback sebagai FPS layar. [Bukti](evidence/v155-m28.txt).

## M29 · kualitas papan dan waktu presentasi

Low mengurangi bayangan pada kartu, papan dan petak. Interaksi fokus dan penanda seleksi dipertahankan. Uji penyimpanan lintas iframe memastikan kembali ke Medium. Tes Android menambahkan sampel TimeStats SurfaceFlinger di AVD khusus pengujian. Filter nama paket debug dan simpan hanya ringkasan jumlah frame, rerata FPS dan bucket interval jika tersedia. Tidak ada perubahan ke gfxinfo kumulatif. Label unavailable berarti kompositor tidak menghasilkan data yang bisa dipakai. Periode pengukuran juga mencakup jeda setelah putaran, sehingga rata-rata periode tidak mengukur FPS saat animasi aktif saja.

## M32 · koreksi gerak reel

M29 mencatat enam frame kompositor selama empat putaran per mode. P95 campuran 300 ms, 665/1.361 frame terlambat. Uji baru menahan jawaban 710 ms dan mengamati koordinat simbol secara langsung selama 475 ms. Sebelum perbaikan seluruh 27 kolom Low hanya memiliki satu posisi. Gaya lama dari xms-hemat.js memaksa animation none pada setiap elemen. Karena itu sampel sebelumnya tidak membuktikan gerakan reel walaupun fungsi, skor, suara dan callback JS lulus.

Batasi larangan animasi lama ke luar dialog slot. Pengaturan pengurangan gerak tetap diutamakan. Setelah perbaikan semua kolom Low bergerak delapan posisi, Medium 28–30 dan Ultra 29–30. Mode pengurangan gerak mempertahankan satu posisi. Uji mencakup 20 jawaban tertunda dan ketuk ganda. Gerak juga menjadi syarat dalam pengukuran Android. [Bukti](evidence/v155-m32.txt).

Soak Chromium sebelum perbaikan tetap berguna untuk stabilitas transaksi tiruan dan siklus buka-tutup. Pisahkan dari uji satu jam setelah perbaikan yang memeriksa posisi pada putaran pertama setiap judul per siklus.

## M33 · Pemeriksaan M32 dan optimasi tampilan

[Android M32](https://github.com/XionManSit/xms-bingo-android/actions/runs/50210236205) lulus secara fungsional. Arsip, hash APK dan 112 berkas tertanam cocok. Sembilan posisi simbol terukur untuk setiap sampel. Rerata kompositor 26,614 FPS Low dan 26,611 FPS Auto termasuk jeda. HWUI melewatkan 33/96 dan 36/97 tenggat. Seluruh alur termasuk rotasi dan pengambilan gambar memiliki 840/1.803 frame terlambat. P95 250 ms. PSS 112.104 KiB. Hasil ini belum mendukung klaim 30 atau 60 FPS stabil.

Peninjauan visual memperlihatkan tangkapan Memory masih memuat Suit dan bagian bawah Catur terpotong pada 320 × 592. M33 memeriksa batas papan, menunggu frame kompositor dan menolak duplikat 39 gambar lobi dan AI di Android. Low menggabungkan kolom yang bergerak serentak ke satu permukaan di dalam bingkai. Batas putaran dan jumlah sel tidak berubah. Pengujian posisi dan tata letak di Chromium tercantum di evidence/v155-m33.txt.

Uji terpisah mesin Node dari versi 0b1aee2 menyelesaikan 10.800 detik. Reversi selesai 180 kali dan masing-masing lima mesin slot diuji 215.760 putaran. RSS maksimum 186.253.312 byte. Durasi pencarian tertinggi 275 ms. Lihat evidence/v155-soak-r22-180m.jsonl dan v155-soak-r22-source.txt. Uji memakai versi tertera pada daftar hash. Belum membuktikan daya tahan WebView, heap perangkat atau semua perubahan sesudahnya.

## M34 · verifikasi M33

[Run 50232312361](https://github.com/XionManSit/xms-bingo-android/actions/runs/50232312361) berhasil. [Bukti](evidence/v155-m34.txt). Mulai dingin 2.202 ms. PSS pada akhir uji 119.402 KiB. Dari 2.269 frame gabungan 777 tersendat (34,24%). P95 gabungan 150 ms. Dalam empat putaran Low dan empat Auto, kompositor melaporkan 27,104 dan 27,012 FPS, meskipun callback mencapai 60 Hz. Belum lulus 30 FPS. Gambar Suit dan Memory berbeda, Catur dan Reversi masuk layar. Terverifikasi 57 PNG termasuk 39 gambar lobi dan papan yang unik. Soak Chromium M32 terputus setelah 580 detik terakhir yang tercatat, sehingga tidak lulus durasi satu jam.

## M36 · respon lambat

Pada M35, posisi reel Low tidak berubah lagi pada jendela 570–910 ms. Jumlah iterasi lama hanya dua. Pertahankan animasi satu lapisan sampai balasan tiba, Stop, penutupan atau batas waktu. Pada 20 respons simulasi tertunda 1.050 ms, semua mode bergerak memenuhi minimal tiga posisi sampel akhir. Mode pengurangan gerak tetap satu posisi. [Data regresi](evidence/v155-m36.txt). Durasi animasi saat jawaban cepat tetap diatur mesin. Hasil DOM ini tidak mengukur FPS GPU Android.

## M39 · hasil Android M36

[Run Android 50234922369](https://github.com/XionManSit/xms-bingo-android/actions/runs/50234922369), [catatan](evidence/v155-m39.txt). AVD API 35 320 × 640, landscape 640 × 320, perangkat lunak Lavapipe. Pemeriksaan 58 PNG termasuk 39 tampilan unik, dialog Force Update serta pemulihan ketika batas dicabut. Skenario gameplay sintetis. Perbandingan empat putaran per mode dengan jeda antarputaran yang sama.

| Pengukuran | M33 | M36 |
|---|---:|---:|
| FPS kompositor Low | 27,104 | 28,547 |
| FPS kompositor Auto | 27,012 | 27,886 |
| Frame Low tersendat | 37/97 | 31/102 |
| Frame Auto tersendat | 39/98 | 32/102 |
| Startup dingin, ms | 2202 | 3425 |
| PSS akhir, KiB | 119402 | 104069 |
| P95 seluruh aktivitas, ms | 150 | 250 |

Sampel pendek mencakup jeda diam dan tidak membuktikan kestabilan 30 FPS. Angka startup dan p95 gabungan memburuk. Skenario gabungan M36 juga memuat pemeriksaan dialog tambahan. Perlu sampel berulang di perangkat nyata. Jangan menafsirkan 59–60 callback JS per detik sebagai FPS kompositor.

## M41 · skenario durasi di Android

Jalankan workflow durasi khusus melalui marker tools/v155-android-soak.json pada branch kandidat. Lingkungan disposable API 35 Lavapipe memakai jalur kerja build debug yang sama tanpa kunci signing. Uji ini terpisah dari suite orientasi dan tidak menghasilkan paket distribusi. OS dalam mode pesawat. WebView hanya memakai akun sintetis, pengiriman eksternal diblokir. Empat putaran per batch dengan jeda balasan sintetis 1,6 detik, tiga batch per kunjungan, lalu Back. Rotasi judul dan mode Low, Auto, Medium. Batasi riwayat simulator dalam memori ke 40 entri.

Simpan hanya angka agregat untuk frame, kompositor, interval callback JS, memori dan CPU proses bila tersedia, jumlah node dan listener. Batas ring HWUI dapat memperpendek sampel. Catat apakah aplikasi masih di depan, putaran per respons tepat satu dan dialog dibersihkan. Jangan menganggap suhu atau baterai AVD mewakili HP. Sampel Chromium awal hanya menguji pengendali. Bukti Android membutuhkan hasil job lengkap, waktu terukur dan pemeriksaan runtime.

## M42 · potongan awal 30 menit

[Sampel](evidence/v155-m42-durasi.txt). Chromium M33 1.804 detik dan 1.850 putaran sintetis. P95 per siklus 16,7–33,3 ms, jeda terpanjang 383,3 ms, 314–338 listener. Angka ini mencakup beban proses lain pada host. Node 1.802 detik, 1.800 langkah, 180.000 pengundian, RSS rata-rata 71,9 MB dan puncak 114,7 MB. Kedua rekaman adalah bagian awal pengujian yang masih berlangsung sehingga complete=false. Tidak dihitung sebagai dua pengujian tambahan. M36 menggunakan pengujian Chromium terpisah setelah revisi dan tidak dicampur dengan M33.
