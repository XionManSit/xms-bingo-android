# Dependensi dan penerimaan V1

Kontrak lintas domain dan batas penulisan disepakati sebelum implementasi. File runtime baru diberi satu pemilik pada checkpoint tugas berikutnya. Saat ini hanya berkas dokumentasi V1 dan indeks AGENTS.md dimiliki CODEX-1.

| Unit | Prasyarat dan penerimaan minimum |
|---|---|
| M01 | M07/M11; UID tetap, reauth, isolasi, migrasi |
| M02 | M01/M07/M11; reconnect, stale generation, aksi ganda, quit/receipt |
| M03 | M02/M05/M11; 8 klasik, 6 AI/27 kombinasi, Gaple 2 pemain, EXP 4 pemain |
| M04 | M05/M07/M11; review G2/H1; backend fair, legalitas/provider, validasi, terkunci sampai gate |
| M05 | M07/M11; trusted atomic ledger, idempotensi, audit, migrasi; no direct client writes |
| M06 | M01/M05/M07/M11; reauth, audit, empat temuan security, no outcome control |
| M07 | satu store/domain, gateway staging, H0-H8, rollback |
| M08 | M07; free tier terverifikasi, fail closed, prioritas transaksi |
| M09 | adapter domain, dua tema, 5 tab, back, target sentuh |
| M10 | M09; aset original/legal, 4 kualitas, HP metrics |
| M11 | M01/M05/M07; admin reauth/role, deny-by-default, regression |
| M12 | M09/M10/M11/M13; signing/package tetap, versionCode naik, lockfile, signed upgrade |

P0 dimulai dengan kontrak UID dan domain, pemetaan data, analisis keamanan, kuota, staging sintetis dan build reproducible. Kait timbal balik M01/M05/M07/M11 diselesaikan melalui review kontrak bersama sebelum satu per satu modul diimplementasikan. P1 dan P2 mengikuti prasyarat di tabel serta gerbang master.
