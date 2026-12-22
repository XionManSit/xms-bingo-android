# Dependensi dan penerimaan V1

Kontrak lintas domain dan batas penulisan disepakati sebelum implementasi. File runtime baru diberi satu pemilik pada checkpoint tugas berikutnya. Saat ini hanya berkas dokumentasi V1 dan indeks AGENTS.md dimiliki CODEX-1.

| Unit | Prasyarat dan penerimaan minimum | Status |
|---|---|---|
| M01 | M07/M11; UID tetap, reauth, isolasi, migrasi | TODO / WAIT |
| M02 | M01/M07/M11; reconnect, stale generation, aksi ganda, quit/receipt | TODO / WAIT |
| M03 | M02/M05/M11; 8 klasik, 6 AI/24 kombinasi, Gaple AI 4 pemain saja; room multiplayer 2/3/4 manusia (konfigurasi host, validasi terpisah), EXP 4 pemain | TODO / WAIT |
| M04 | M05/M07/M11; review G2/H1; backend fair, legalitas/provider, validasi, terkunci sampai gate | TODO / WAIT |
| M05 | M07/M11; trusted atomic ledger, idempotensi, audit, migrasi; no direct client writes | TODO / WAIT |
| M06 | M01/M05/M07/M11; reauth, audit, empat temuan security, no outcome control | TODO / WAIT |
| M07 | satu store/domain, gateway staging, H0-H8, rollback | TODO / WAIT |
| M08 | M07; free tier terverifikasi, fail closed, prioritas transaksi | TODO / WAIT |
| M09 | adapter domain, dua tema, 5 tab, back, target sentuh | TODO / WAIT |
| M10 | M09; aset original/legal, 4 kualitas, HP metrics | TODO / WAIT |
| M11 | M01/M05/M07; admin reauth/role, deny-by-default, regression | TODO / WAIT |
| M12 | M09/M10/M11/M13; signing/package tetap, versionCode naik, lockfile, signed upgrade | TODO / WAIT |
| M13 | Koordinasi QA sejak P0. Penutupan bergantung pada bukti M01–M12 sesuai SHA, checklist dan persetujuan, regresi, uji HP fisik, audit keamanan APK dan pemindaian malware. CHATGPT-1 mengoordinasi, CHATGPT-2 meninjau, CODEX-1 mengintegrasikan dan menulis setelah mendapat mandat. | TODO / WAIT |

P0 dimulai dengan kontrak UID dan domain, pemetaan data, analisis keamanan, kuota, staging sintetis dan build reproducible. Kait timbal balik M01/M05/M07/M11 diselesaikan melalui review kontrak bersama sebelum satu per satu modul diimplementasikan. P1 dan P2 mengikuti prasyarat di tabel serta gerbang master.

M12 memakai kriteria QA M13 yang ditetapkan sejak P0. Penyelesaian build dan upgrade M12 kemudian menjadi masukan untuk review final M13.
