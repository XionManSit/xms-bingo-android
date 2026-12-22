# Keputusan V1

Gunakan SHA Hermes yang disetujui untuk Direct Upgrade. Master tetap utuh. Tahap inisialisasi hanya mencakup dokumentasi. Lihat keputusan penggunaan komponen dan kondisi penerimaan di [audit fondasi](V1-BASELINE-AUDIT.md).

## V1-DEC-GAPLE-AI-01 — owner approved 22 Desember 2026 WIB
Keputusan owner 22 Desember 2026: Domino Gaple vs AI hanya 4 pemain (1 manusia + 3 AI), Easy/Normal/Hard. Hapus pilihan 1 manusia + 1 AI; tolak konfigurasi 2 pemain di mode AI. Multiplayer sesama manusia tidak diubah; validasi aturan 2 manusia tetap terpisah bila relevan. Total kombinasi QA AI menjadi 24 (Ular Tangga 6, Ludo 6, Gaple 3, Perang Kapal 3, Sambung Kotak 3, Catur 3).
Baseline M03-M 0556049634856749f342b4bb07bcd46c5ac1b387 sudah menyediakan domain sintetis empat seat; tidak ada implementasi duel AI di unit tersebut. M03-N hanya AI Gaple empat seat. UI/runtime rejection dan seluruh QA belum dilakukan. Scope dokumen saja dalam revisi ini.

## V1-DEC-GAPLE-ROOM-02 — owner approved
Keputusan owner 22 Desember 2026 — Domino Gaple multiplayer: pilihan 2, 3, atau 4 manusia ditampilkan langsung di room (pengaturan kapasitas oleh host sebelum mulai), bukan menu pilihan terpisah. Tidak ada AI pengisi kursi dalam multiplayer manusia. Vs AI tetap 1 manusia + 3 AI, Easy/Normal/Hard; tidak boleh memilih 2/3 seat AI. Aturan fixture dua/tiga manusia: masing-masing tujuh domino, sisanya stock (mengikuti engine lama; validasi play/draw/pass, ACL kapasitas dan ready/start masih wajib). Empat manusia: masing-masing tujuh domino, stock kosong. Tidak mengubah katalog 13 game atau 24 kombinasi AI. Implementasi room dan uji runtime belum selesai.
