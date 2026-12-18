# Cakupan 26 permainan V155

Bukti per lingkungan. Belum ada kelulusan 26/26 secara menyeluruh pada HP nyata. Semua identitas, room dan saldo menggunakan data sintetis.

| Judul | Android debug M36 | Chromium | Backend emulator |
|---|---|---|---|
| Bingo 75 | Lobi | 75 ronde hingga klaim pertama | Belum diuji dengan room live |
| Bingo Multiplayer | Lobi | 25 ronde hingga klaim pertama | Belum diuji dengan room live |
| Tic Tac Toe | Lobi dan papan | 3 aksi pemain, 3 balasan Worker | Pertandingan tervalidasi |
| Ular Tangga | Lobi dan papan | 34 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Connect Four | Lobi dan papan | 5 aksi pemain, 5 balasan Worker | Pertandingan tervalidasi |
| Suit | Lobi dan papan | 3 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Memory Match | Lobi dan papan | 22 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Tebak Angka | Lobi dan papan | 3 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Kuis Cepat | Lobi dan papan | 10 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Tebak Kata | Lobi dan papan | 2 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Gomoku | Lobi dan papan | 5 aksi pemain, 4 balasan Worker | Pertandingan tervalidasi |
| Bingo Kilat | Lobi | 75 ronde hingga klaim pertama | Belum diuji dengan room live |
| Tebak Emoji | Lobi dan papan | 10 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Ludo | Lobi dan papan | 147 aksi pemain, 157 balasan Worker | Belum ada bukti ranking resmi |
| Domino Gaple | Lobi dan papan | 21 aksi pemain, 27 balasan Worker | Belum ada bukti ranking resmi |
| Kartu Warna | Lobi dan papan | 11 aksi pemain, 10 balasan Worker | Belum ada bukti ranking resmi |
| Perang Kapal | Lobi dan papan | 35 aksi pemain, 35 balasan Worker | Belum ada bukti ranking resmi |
| Sambung Kotak | Lobi dan papan | 8 aksi pemain, 16 balasan Worker | Pertandingan tervalidasi |
| Reversi | Lobi dan papan | 30 aksi pemain, 30 balasan Worker | Pertandingan tervalidasi |
| Catur | Lobi dan papan | 36 aksi pemain, 36 balasan Worker | Pertandingan tervalidasi |
| Tebak Gambar | Lobi dan papan | 6 aksi pemain, 0 balasan Worker | Belum ada bukti ranking resmi |
| Dragon | Reel, bonus dan Back | Empat ukuran layar, respons lambat | Spin melalui HTTP dan ledger |
| Pharaoh | Reel, bonus dan Back | Empat ukuran layar, respons lambat | Spin melalui HTTP dan ledger |
| Golden | Reel, bonus dan Back | Empat ukuran layar, respons lambat | Spin melalui HTTP dan ledger |
| Double Fortune | Reel, bonus dan Back | Empat ukuran layar, respons lambat | Spin melalui HTTP dan ledger |
| Mega Fortune | Reel, bonus dan Back | Empat ukuran layar, respons lambat | Spin melalui HTTP dan ledger |

Uji AI M32 menjalankan satu pertandingan per judul. Logika papan tidak berubah sampai M36. Permainan dengan nol balasan Worker menggunakan logika lokal langsung. Satu kemenangan tidak membuktikan kekuatan AI. Uji Bingo M38 mengevaluasi urutan angka hingga klaim sah. Validasi server enam papan dan lima slot memakai handler lokal M35, terpisah dari simulasi visual WebView.

Sumber rekaman tersedia di [AI](evidence/v155-m32-matches.jsonl), [HTTP](evidence/v155-m36.txt), [Bingo](evidence/v155-m38.txt) dan [Android](evidence/v155-m39.txt).
