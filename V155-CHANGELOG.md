# XMS Bingo 1.55.0 (15501) · Private Beta

Paket uji untuk pemilik. Kandidat ini belum lulus Gold Master. Tidak ada perubahan pada Firebase produksi, rilis publik, ataupun branch main.

## Yang berubah sejak V154

- Masuk dan Daftar menjadi dua pintu masuk. Akses game mensyaratkan akun dan koneksi. Permainan dijeda ketika sesi tidak lagi terverifikasi.
- Katalog memuat 21 permainan lama dan lima Slot Spin. Dragon, Pharaoh, Golden, Double Fortune dan Mega Fortune memakai grafis serta suara lokal, 50 simbol, 114 petak dan lima dunia bonus.
- Mode AI lokal tersedia untuk 18 permainan papan. Papan yang didukung dapat memulihkan sesi setelah gangguan singkat. Bingo dan slot tidak melawan AI.
- Slot beralih ke lanskap. Tombol Back mengembalikan orientasi. Tersedia pengaturan grafis, gerakan, suara, musik dan getaran.
- Rancangan saldo slot tunggal dimulai dari nol. Admin memberi koin gratis. Pemain hanya dapat mengembalikan koin ke admin. Tidak ada nilai uang, pembelian, pencairan atau konversi. Backend mencatat hasil dan transaksi terpisah dari data lama.
- Kontrol admin mencakup pencarian, konfirmasi tindakan, moderasi, pemulihan sesi dan [Force Update](V155-FORCE-UPDATE.md). Aplikasi memeriksa minimum versi sebelum permainan dan saat sesi diperbarui.

## Perbaikan setelah M33

- Mempertahankan animasi Low selama menunggu respons lambat dan memperbaiki judul konfirmasi admin di ponsel kecil.
- Mencatat perubahan minimum versi dan audit dalam satu operasi. Menghentikan permainan yang versinya di bawah minimum. Memberi admin jalur pemulihan bila rilis tujuan ditarik.
- Memisahkan paket Private Beta dari paket upgrade. Memperluas pengujian penyelesaian AI, klaim tiga Bingo, backup kebijakan dan pemulihan ranking.

## Memilih APK

| Berkas | Tujuan |
|---|---|
| XMS-V155-Private-Beta.apk | Instalasi terpisah dengan ID io.github.xionmansit.twa.test. Data V154 tidak dibagikan ke paket ini. |
| XMS-V155-Upgrade-15401.apk | Uji pembaruan langsung dari V154 (15401) pada ID io.github.xionmansit.twa. Android akan mengganti aplikasi lama. |

Cocokkan SHA-256 dengan SHA256-APK.txt sebelum instalasi. Selalu gunakan profil atau perangkat uji. Paket .test debug lama bisa ditandatangani berbeda. Bila Android menolak sertifikat, hentikan instalasi. Jangan menghapus aplikasi lama atau membersihkan data. Pembaruan balik ke V154 dengan kode lebih rendah tidak dijamin. Jangan gunakan akun utama untuk pengujian.

## Batas kandidat

Layanan spin akun dan hasil resmi masih dikunci sampai backend tepercaya serta verifikasi aplikasi tersedia. Akses pemain dapat ditolak jika Rules baru belum aktif. Pengujian menggunakan emulator dan identitas sintetis. Pemasangan APK signed dan migrasi akun Firebase diuji terpisah. Target FPS, stabilitas di perangkat fisik, pengujian jaringan dan seluruh pertandingan resmi belum terverifikasi. Lihat [cakupan 26 game](V155-GAMES.md) dan [checklist](V155-RELEASE-CHECKLIST.md).
