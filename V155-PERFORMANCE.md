# V155 · Pengukuran performa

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
