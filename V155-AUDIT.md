# Kajian praimplementasi · 17 Desember 2026

## R01–02 · Dampak perubahan

- 62de4be menambah enam perubahan dokumentasi saja di atas 09g. Bukti c413f83 hanya historis. Paket dari capacitor.config.json, nama versi dan kode dari configure-android.py cocok. Generator memaksa portrait. Uji ulang WebView, insets, Back, penandatanganan dan upgrade.
- Node >=22, Capacitor 8.0.0, SDK Firebase 10.12.2, sharp 0.35.5. npm memperingatkan tar 6.2.1 usang. prepare-android.cjs menyalin web-files.json, SDK Auth dan 60 bitmap. Sinkronkan sw.js dan jalur Spark, pertahankan 15 WebP arcade serta generator tools/v155-studio.py.
- index mengelola iframe dan token, landing memulihkan akun, xms-134/135/137/141/154 dan menu lama memasang jalur lokal. Audit semua handler dan deep link. Jangan menganggap profil tersimpan sebagai izin. Pertahankan mesin dan tes deterministik, ganti skenario UI arcade/latihan sebelum penerimaan.
- RTDB menolak default di akar. Ledger poin lama dan Rules lama tidak mengesahkan hasil slot. firebase.json menyebut functions tetapi direktori tidak ada. Butuh layanan tepercaya, pembatasan akses, idempotensi, audit hasil ranking lama, uji emulator, rencana biaya dan persetujuan produksi terpisah.
- Tinjau ulang simulasi untung-untungan, klasifikasi usia dan distribusi. Kajian lama di bawah bukan persetujuan.

## Arsip sebelum revisi

## Distribusi dan legalitas

- [Permenkominfo 2/2024 tentang Klasifikasi Gim](https://peraturan.go.id/files/permenkominfo-no-2-tahun-2024.pdf), pasal 9–12, mengecualikan simulasi judi dari kelompok lebih muda. Pasal 13 huruf g membahas permainan untung-untungan tanpa pembayaran atau aset yang dapat ditukar pada kategori 18+. Pasal 14 melarang klasifikasi konten tertentu yang memfasilitasi pencairan atau melanggar hukum. Kategori usia tidak otomatis memberi izin. Fitur chat perlu penilaian tersendiri sesuai pasal 12 dan 13.
- [UU 1/2024](https://peraturan.go.id/files/uu-no-1-tahun-2024.pdf), pasal 27 ayat (2), penjelasannya dan pasal 45 ayat (3) mengatur distribusi konten perjudian. [KUHP, UU 1/2023](https://peraturan.go.id/files/uu1-2023.pdf) pasal 426–427 mengatur penyediaan kesempatan dan permainan judi tanpa izin. Lihat juga [UU 1/2026](https://peraturan.go.id/files/uu-no-1-tahun-2026.pdf) mengenai penyesuaian pidana. Penilaian ini untuk desain produk dan tidak menggantikan pendapat hukum.
- [Kebijakan Google Play](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en) membatasi permainan uang nyata dan promosi judi. Ketentuan simulasi slot dalam bagian iklan perjudian berlaku dalam konteks iklan itu. [Families](https://support.google.com/googleplay/android-developer/answer/9893335?hl=en) mengecualikan perjudian nyata maupun simulasi dari konten anak. Belum ada bukti kelayakan usia, klasifikasi, wilayah, dan persetujuan Play untuk menambahkan slot. Distribusi GitHub tidak menghapus kewajiban hukum.
- Keputusan sesuai bagian C spesifikasi adalah teka-teki putar simbol gratis dengan target dan langkah terencana. Tanpa hasil acak bernilai, taruhan, pengali saldo, tabel pembayaran, jual beli, transfer, hadiah bernilai, penukaran atau iklan judi. Wild, kombo dan bonus hanya mekanik pemecahan teka-teki. Bet dan RTP tidak berlaku. Mode latihan tetap terbuka tanpa login. Poin apresiasi disimpan terpisah dan tidak memengaruhi papan. Penilaian produk secara keseluruhan dan klasifikasi IGRS perlu ditinjau lagi sebelum distribusi.

## Arsitektur

V154 resmi 86bcf9b. Shell index.html membungkus landing, admin, bingo75, multi dan papan. REST dengan token Firebase dan ETag tersedia di shell. Gunakan kembali identitas, menu, chat dan statistik. Papan lama, mesin, saldo, dan awalan room tetap terpisah dari arcade. Tambah cabang khusus pada Rules, uji akses melalui RTDB Emulator. Gunakan ledger per UID dengan prasyarat versi dan bukti histori. Spark tidak menjadikan perhitungan skor klien otoritatif. Skor latihan lokal tidak memberi hak ekonomi. APK Capacitor memakai www mandiri, Web Spark memakai cache setelah kunjungan pertama. Kunci rilis tetap di GitHub.

Masalah awal mencakup empat tab, jalan pintas berulang, angka 21 yang disalin di beberapa layar, dan penanda rilis V154 yang masih aktif. Jangan gunakan alur publikasi main.

## R08–10 · keputusan arsitektur
Ledger slot memakai Firestore dengan transaksi per akun dan dokumen idempotensi per aktor/UUID agar tidak perlu mengunduh seluruh riwayat RTDB. Setiap pengembalian masuk sebagai entri dengan penerima UID admin terverifikasi. Saldo dan riwayat lama di RTDB tetap terpisah. Admin SDK memverifikasi ID token termasuk pencabutan, direktori pengguna serta admin RTDB. Firestore Rules yang baru menutup SELURUH akses langsung. Sebelum integrasi, inventarisasi koleksi/rules yang mungkin sudah ada pada proyek tujuan. Jangan menimpa konfigurasi yang aktif. Functions dan Firestore dapat memerlukan billing, tinjau kuota, biaya dan lokasi data sebelum izin pemilik. Tidak ada deployment.

Instal npm ci --prefix functions, npm install --no-package-lock di root. Uji dengan Firebase CLI 14.22.0 dan JDK 21 menggunakan firebase emulators:exec --project demo-xms-v155 --only firestore,database "node tools/v155-slots.cjs && env -u HTTP_PROXY -u http_proxy node tools/v155-emulator.cjs". Uji Firestore memanggil modul transaksi langsung. Token Auth, HTTPS Function dan biaya riil belum diuji.

## R12 · simulasi autentikasi
Jalankan dari root dengan CLI Firebase tersedia di PATH. Skrip HTTP mengikat Express ke loopback dan memanggil handler Functions di proses lokal memakai emulator Auth, RTDB dan Firestore. Kredensial pengujian hanya di memori.

    firebase emulators:exec --project demo-xms-v155 --only auth,firestore,database "node tools/v155-slots.cjs && env -u HTTP_PROXY -u http_proxy timeout 60 node tools/v155-emulator.cjs && env -u HTTP_PROXY -u http_proxy timeout 80 node tools/v155-http.cjs"

Kosongkan variabel proxy hanya untuk koneksi loopback emulator. Seluruh uji tidak memerlukan produksi.

## R27 · aturan Wild
Enumerasi 3.125 kombinasi satu payline menemukan bahwa Scatter setelah tiga atau empat Wild menghilangkan hadiah untuk rangkaian Wild sebelumnya. Perbaikan menghentikan garis tepat pada Scatter dan tetap membayar rangkaian yang sah. Perhitungan independen tools/v155-slot-math.cjs dengan bobot 5/34/30/26/5 menghasilkan peluang garis menang 13,1735%, peluang minimal tiga Scatter dari 15 petak 3,6200% dan minimal empat Scatter 0,5467%. Nilai harapan total 8,9658 koin per 10 koin jika semua putaran gratis turunannya dipakai, tanpa batas saldo dan tanpa perubahan aturan. Hanya simulasi, tanpa nilai ekonomi. Ini hasil teoretis, tidak menguji distribusi acak layanan produksi.

## M02 · Papan sampai 30 kotak

Pertahankan 15 posisi yang dinilai agar bobot, hadiah dan ekspektasi R27 tidak berubah. Sebelum simbol diundi, RNG memilih tiga baris aktif siklik, masing-masing berisi lima posisi berurutan. Pada lebar enam, kolom awal bergantian. Hanya posisi aktif yang dihitung, termasuk Scatter. Setiap posisi dapat aktif, bingkai dipilih terpisah dari hasil. Semua 30 posisi bingkai diuji untuk kelima ukuran. Normal Win 10–24, Big 25–59, Mega 60–99 dan Super mulai 100 adalah label presentasi atas total hadiah kotor, tanpa tambahan pembayaran. Uji dengan node tools/v155-slot-math.cjs.

## M07 · 50 item per revisi pemilik

Setiap tema memuat dua atlas transparan lokal 1280 × 256. Satu untuk lima item biasa, satu untuk Wild, Special A/B/C dan Scatter. ID 0–4 tetap valid untuk riwayat lama. Item baru 5–9 mewarisi kelompok A/A/B/B/C. Dua bentuk berbeda dengan huruf sama cocok. Angka pada tabel aturan menunjukkan peluang per kotak. Bobot per ID ialah 5, 6, 6, 6, 5, 14, 14, 12, 12, 20 persen. Total per kelompok tetap 5/34/30/26/5. Bintang menandai Special tanpa pengganda tersembunyi.

Enumerasi berbobot 10⁵ susunan satu garis dibandingkan dengan mesin lima kelompok lama. Peluang garis berhadiah 13,1735%. Hanya 15 posisi terang dihitung. Peluang minimal tiga Scatter 3,6200% dan minimal empat 0,5467%. Ekspektasi simulasi termasuk putaran gratis 8,965815 per 10 unit virtual sesuai mesin awal. Ini parameter simulasi untuk verifikasi, tanpa persetujuan nominal ekonomi atau aktivasi akun. Lihat evidence/v155-m07.txt. Hasil uji presentasi terkontrol menggunakan data sintetis termasuk skenario tanpa hadiah dan bonus. Audio diukur melalui pemicu Web Audio, belum dinilai dengan speaker fisik.

## M09 · Exclusive Scatter dan Cinematic Gaming

Set Blender Cycles lokal dibangun dengan tools/v155-worlds.py. Jalankan tools/v155-art.cjs dengan direktori model dan dunia sebagai dua argumen lalu tools/v155-atlas.cjs. Total 25 WebP termasuk atlas dan sampul sebesar 2.015.438 byte. Semua musik, bunyi tombol dan aksen disintesis lokal. Firestore tidak menyimpan aset. Berkas latihan tersimpan di perangkat per game hanya saat ada bonus aktif, maksimum 256 susunan atau 24 jam. Saat dibuka, hasil dan sisa dihitung ulang. Data rusak diabaikan. Jika penyimpanan tidak tersedia aplikasi memperingatkan pemain. Tidak ada kredit akun dari latihan. Riwayat latihan biasa terikat sesi.

Keputusan permainan tetap dari XMSSpin.score. Saat 3+ Scatter aktif tambahkan tiga putaran, tanpa perubahan peluang atau ganti biaya. Putaran pemicu berbayar tidak masuk subtotal bonus. Pemicu ulang gratis ikut subtotal. Stop membatalkan antrean dan Lewati hanya memotong efek. Kembali ke dunia utama setelah bonus habis. Mode hemat dan reduced motion melewati gerbang animasi. Hanya perubahan adegan yang memakai animasi, tanpa pengundian ulang.

Di emulator, ringkasan bonus akun dan statistik agregat berada dalam transaksi ledger bersama hasil. Monitor menghitung jumlah hadiah dibagi biaya tanpa mencampur pengiriman admin. Penghitung hanya berlaku sejak pemasangan kode baru di lingkungan uji, tanpa klaim saldo total historis. Pemulihan memakai rekonsiliasi ID transaksi sebelum membaca dompet. Uji UI tidak mengaktifkan layanan produksi. Skenario tetap pada Playwright dan WebView disisipkan dari test runner, tanpa opsi untuk mengatur hasil di aplikasi.

## M10 · R04 setelah M09a

Keputusan eksplisit pemilik menutup latihan slot. Kartu Main membuka jalur akun dengan validasi sesi dan riwayat server. Rekaman latihan lama tidak dibaca, tidak dikirim dan tidak dikonversi. Klien masih menghitung ulang tabel untuk memastikan tampilan sesuai hasil resmi. Pada Spark tanpa layanan tepercaya tombol spin tetap terkunci. Pengujian menggunakan fixture khusus tools di luar manifest. Perubahan cache art3 menghapus cache art2 saat aktivasi. Data V154, Rules dan ledger tidak diubah.

Run [50145582197](https://github.com/XionManSit/xms-bingo-android/actions/runs/50145582197) lulus untuk M09a saja. ZIP 17159375931 terverifikasi dengan SHA-256 8044a01d1241b6a27af4287b1c7ef408243fab26606282b4b485114f3d363e90. APK debug f82911772016486aac1e64e671454c721f35e46fb91770e829f235e264d45a1d, sertifikat debug 84c647795034fcace061840b66d37d9120c1779f745b348f268d51dd7d29c595. 112 berkas cocok. Bukti ini historis karena APK tersebut memuat latihan.

## M12 · R18–19

Sebelum perbaikan, kegagalan RTDB yang terlambat dapat memutus sesi baru. Nomor generasi membatasi respons ke sesi awal. Uji reload memakai token Auth Emulator, profil sintetis di Chromium dan handler HTTP di loopback. Pemeriksaan App Check di luar emulator tetap wajib.

    firebase emulators:exec --project demo-xms-v155 --only auth,firestore,database "node tools/v155-slots.cjs && node tools/v155-emulator.cjs && node tools/v155-http.cjs --browser"

Jalankan dari root setelah npm run prepare:embedded, dengan Chromium, Playwright, Java 21 dan paket functions tersedia. Batasi tujuan emulator ke loopback. Integrasi browser mengganti URL layanan hanya di memori. Produksi tetap terkunci. Data Firestore mendapat lastByGame per UID yang ditulis atomik dan menunjuk entri immutable per judul. Versi lama tanpa referensi masih bisa membaca 30 entri terbaru. Snapshot lama memerlukan pengisian indeks dari riwayat lengkap saat migrasi. Jangan mengimpor tanpa audit.

## M23–26 · kelanjutan M22

Bukti upgrade signed M22 dan 60 menit disimpan di M23. R29 menambah migrasi V154 dari tag terverifikasi dalam satu konteks Chromium. Uji tidak menyentuh produksi. Perubahan M25 menyatukan ukuran petak, membatasi lapisan animasi dan menambah pengukuran frame. M26 menyimpan status sementara AI di memori setelah putus jaringan. Dialog sesi sebelumnya ditutup, peran dan sesi diverifikasi sebelum lanjut. Tidak ada koleksi, izin atau perubahan aset biner baru. APK M22 mendahului kedua perubahan runtime.

## M35 · dampak Force Update

Perubahan [pembaruan wajib](V155-FORCE-UPDATE.md) meliputi guard, dua pemanggil transaksi, kontrol admin, dua handler Functions dan dua lokasi RTDB baru. Regenerasi Rules melalui tools/v155-rules.cjs. Konfigurasi dan audit tidak menyentuh data V154 atau saldo. Tidak ada URL dari panel. Periksa izin baca kebijakan dan dukungan versi server sebelum rollout. Tanpa deployment, status tetap terisolasi.
