# V156 · T06zi · Perbaikan lifecycle Worker AI — verifikasi Android tertunda

Lanjutkan review di checkout terpisah `hermes-v156-worker-fix`. Jalankan probe `tools/v156-native-probe.cjs` dan build runtime dari sumber branch ini pada AVD Android API 36/WebView yang tersedia. Uji empat giliran Catur per sesi, sesi buka/tutup berulang, timeout per fase, ID permintaan, dan teardown; simpan diagnosis lengkap. Workflow repo saat ini dibatasi ke branch kandidat, jadi jangan memindahkan atau menerbitkan patch untuk memicu CI tanpa koordinasi.

Build signed/upgrade dan soak pada sumber perbaikan belum diverifikasi. Jangan push/merge, ubah Firebase, atau menutup gate rilis tanpa persetujuan dan bukti yang sesuai.
