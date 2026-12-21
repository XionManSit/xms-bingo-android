DIRECT UPGRADE: Bagian awal MASTER-PROMPT-V1.md (21 Des 2026) mengganti syarat selesai/rilis V156; audit fondasi, SHA dan izin aktivasi tetap wajib.

Matriks historis untuk traceability 335 usulan lama; bukan daftar implementasi tambahan. 257 usulan terbaru sudah ditempatkan pada domain aktif master. Gunakan satu implementasi per kemampuan, dan spesifikasi aktif master sebagai otoritas.

CATATAN REVISI: MASTER-PROMPT-V1.md bagian ADDENDUM WAJIB adalah acuan terbaru jika terdapat konflik.

# Matriks konsolidasi persyaratan V1

335 adalah angka historis, bukan jumlah persyaratan unik yang dapat dihitung dari arsip. Berikut 13 kelompok pemilik pekerjaan; bukan 13 mesin terpisah. Setiap baris mempertahankan nama fungsi sumber. Pemilik utama mengoordinasikan dependensi dengan modul lain.

## M01 — Identitas, profil dan privasi
- R05: Profil: Username Change terbatas, Avatar Preview, Profile Privacy, Player Search, Favorite Game, Recent Game, Achievement Showcase, Account Recovery.
- R10: Account Protection, Username Reservation, Device Logout, Account Deletion, Player Status, Do Not Disturb, Chat Translation lokal gratis jika layak, Chat Moderation.
- R17: Smart Player ID permanen, Account Migration, Data Export, Profile Cache, Session Revocation, Account Status, Privacy Consent, Data Retention.
- R25: Welcome Center, Continue Playing, Personal Dashboard, Game Recommendation reguler saja, Settings Memory, Game Search, Connection Warning, Feedback Center.
- R32: Player Experience: Notification Group, Room Bookmark, Invitation Expiry, Profile Completion, Avatar Cache, Unread Counter, Online Privacy, Language Consistency.

## M02 — Multiplayer, room dan pemulihan
- R03: Multiplayer: Room Password, Ready Check, Turn Timer, AFK Detection, Surrender, Draw Request (jika sah), Room Invitation, Match Result, Room Cleanup, Connection Recovery.

## M03 — Mesin game, AI dan aturan
- R02: AI: Personality, Thinking, Difficulty, Turn Indicator, Move Highlight, Game Resume, AI Statistics, AI Record, Board Zoom, Game Tutorial.
- R09: Game Rule Center, First Turn, Match Validation, Draw Detection, Score Calculation, AI Fair Play, Match Classification, EXP Validation.
- R16: Smart Match ID, Game State Validator, Match Cancellation, Player Timeout, AI Difficulty Balance, Match History Filter, Room Code Validator, Rule Version.
- R33: Game Quality: Rule Compatibility, Match Dispute, Turn Recovery, Match Integrity, Board Orientation, Player Color, Result Confirmation, Game Accessibility.

## M04 — Slot, hasil dan sesi
- R01: 35 Slot Enhancement: Smart Bet Memory, Bonus Recovery, Spin Lock, Result Recovery, Session Summary, Balance Sync, Bonus Summary; Dynamic Reel Lighting, Premium Button Animation, Cinematic Loading, Dynamic Symbol Shadow, Smooth Balance Counter, Premium Number Display, Smart Landscape Layout, Symbol Preview, Smart Effect Control; Audio Focus, Dynamic Audio Mixer, Exclusive Bonus Audio, Smart Haptic, Background Audio Stop; Slot Health, Transaction Search, Bonus Inspector, Balance Reconciliation, Config Version/Rollback, Slot Maintenance, Daily Report; Asset Cache, Request Deduplication, History Pagination, Idle Mode, Quota Protection, Session Timeout. Jumlah historis 35, daftar nama dapat mewakili fungsi gabungan.
- R04: Slot: Paytable Preview, Bonus Resume, Pending Spin Recovery, Coin Format, Animation Skip, Symbol Quality, Session Limit, Net Result, Fairness Audit, Result Verification.
- R11: Bonus State Protection, Transaction Receipt, Payout Verification, Probability Validator, Coin Overflow Guard, Session Recovery, Result Transparency, Animation Integrity.
- R19: Spin Receipt ID, Bonus Version Lock, Payout Overflow Test, RNG Audit, Interrupted Spin Test, Paytable Version Lock, Session Pause, Loss Display.

## M05 — Ledger, ekonomi dan EXP
- R28: Cooldown, Daily Coin Limit, Playtime Monitor, Fairness Information, Bonus Expiry Protection, Ledger Verification, Randomness Test, Configuration Integrity.

## M06 — Admin, moderasi dan operasi
- R06: Admin: Player Filter, Bulk Preview, Duplicate Protection, Account Suspension, Ban Duration, Announcement, Scheduled Maintenance, Admin Search, Export CSV, Security Alert.
- R12: Admin PIN, Admin Session Timeout, Coin Distribution Report, Economy Monitor, Player Complaint Center, Admin Action Recovery melalui koreksi ledger, Feature Schedule, System Audit.
- R18: Dashboard Widget, Quick Action, Audit Filter, Report Archive, Coin Supply Limit, Maintenance Countdown, Player Warning, Emergency Read-Only.
- R29: Admin Two-Factor, Admin Risk Alert, Bulk Operation Queue, Report Resolution, Moderator Scope, Dashboard Customization, Incident Timeline, System Status Page.
- R34: Admin Protection: Admin Reauthentication, Coin Dry Run, Admin Audit Integrity, Permission Preview, Bulk Cancellation (hanya antrean belum diproses), Admin Conflict Guard, Account Lock Reason, Audit Pagination.

## M07 — Hybrid API, data dan recovery
- R07: Hybrid: API Health Check, Circuit Breaker, Retry Queue, Database Index, Schema Migration, Data Consistency, Quota Forecast, Backup Verification, Secret Rotation, Cost Lock.
- R13: Service Isolation, API Versioning, Data Ownership, Cross-Cloud Recovery, Network Compression, Clock Synchronization, Quota Reserve, Disaster Recovery.
- R20: API Request ID, Database Health, Service Dependency, Data Checksum, Backup Retention, Recovery Checkpoint, API Compatibility, Quota Priority.
- R24: Self Diagnostics, Error Classification, Performance Baseline, Configuration Validator, Feature Dependency, Degraded Mode, Resource Allocation, Recovery Priority.
- R35: Hybrid Reliability: Service Timeout, Schema Compatibility, Transaction Reconciliation, Orphan Data Detection, Migration Dry Run, Backup Manifest, Recovery Verification, Quota Reset Monitor.

## M08 — Kuota, cache dan biaya
- R30: Egress Monitor, Query Optimizer, Storage Forecast, Cache Invalidation, Request Batching, Retry Backoff, Free Tier Monitor, Billing Lock jika didukung.

## M09 — UI, navigasi dan aksesibilitas
- R08: UI: Font Scaling, Touch Area, Screen Rotation, Keyboard Handling, Safe Area, Thermal Control, Loading Skeleton, Error Message, Notification Filter, Accessibility.

## M10 — Grafis, audio dan performa
- R14: Texture Atlas, GPU Detection, Animation Pool, Asset Preloading, Audio Compression, Frame Monitor, Low Memory Recovery, Asset Verification.
- R26: Dynamic Material Engine, Adaptive Shadow Engine, Premium Board Texture, Cinematic Camera, Particle Budget, Dynamic Background Quality, Premium Transition Engine, Asset Deduplication.

## M11 — Keamanan, autentikasi dan audit
- R27: Token Expiration, Permission Audit, API Abuse Detection, Input Sanitization, Dependency Security, Security Headers, Sensitive Log Filter, Tamper Detection.

## M12 — APK, update dan branding
- R21: Edge-to-Edge, Tablet Layout, Touch Feedback, App Lifecycle, Permission Manager, Screen Wake saat match, Text Overflow, Low Storage Detection.
- R23: Pertahankan Age Rating relevan, Privacy Policy, License Inventory, Signing Protection, Release Channel APK; hapus kewajiban publikasi toko dan aset toko.
- R36: APK Professional: Installation Check, Update Space Check, Update Compatibility, First Launch, Startup Recovery, Asset Fallback, Display Compatibility, Branding Validator.

## M13 — QA, build dan governance
- Lean Execution: 20 penyempurnaan terintegrasi pada efisiensi Guardian, recovery checkpoint dan antrean CI; verifikasi melalui ID tes kontrol yang ada, bukan modul runtime baru.

- R15: Feature Deduplication, Dependency Mapping, Build Cache, Test Selection, Code Quality Gate, APK Size Guard, Release Evidence, Scope Freeze.
- R22: Visual Regression, Long Session Test, Network Simulation, Concurrent Transaction Test, Migration Regression, Cloud Failure Test, Physical Device Checklist, Release Rollback Test.
- R31: Dead Code Cleaner, Module Isolation, Dependency Lock, Reproducible Build, Release Comparison, Technical Debt Monitor, Documentation Sync, Acceptance Criteria.
- R37: Final Quality Control: Broken Button Audit, Broken Link Audit, Empty Page Audit, Text Consistency, Placeholder Detector, Feature Completeness, Release Manifest, Final Evidence.

- Efisiensi konteks: gabungkan 15 kemampuan penghemat token ke kontrol Guardian, checkpoint, test selection dan build cache yang ada; tidak ada modul APK atau registri usulan baru.

- M13: penyempurnaan efisiensi dan recovery terbaru terintegrasi dalam kontrol Guardian, checkpoint dan Super Fast Track; tidak ada modul runtime atau file usulan baru. Validasi peta repo, anggaran konteks, fingerprint, jurnal remote, reuse bukti, critical path, konflik dan coverage melalui tes kontrol yang ada.

## Kriteria penerimaan
Setiap R memiliki daftar subfungsi, ID tes per subfungsi, status TODO/PASS/FAIL/BLOCKED/NOT RUN, SHA dan bukti. Jangan menandai satu baris PASS bila subfungsi belum lulus. Modul lintas domain menggunakan API bersama, bukan salinan implementasi.


Pembaruan Final Security Edition: Smart APK Security & Malware Scan wajib sebelum distribusi Private Beta, rilis resmi dan setiap update. Ikuti APK-SECURITY-MALWARE-SCAN.md dan bagian terbaru MASTER-PROMPT-V1.md. Catat bukti V1-APK-SECURITY-REPORT.md; jika belum lulus, blokir distribusi. Target Rp0, tanpa bypass proteksi.


Pembaruan final: delapan penguatan keamanan wajib pada APK-SECURITY-MALWARE-SCAN.md dan MASTER-PROMPT-V1.md berlaku untuk seluruh jalur pengembangan, checkpoint dan gate distribusi. Gabungkan dengan modul yang ada; jangan rilis jika belum lulus.


PEMBARUAN WAJIB TRANSFER V1 — Transfer pending kedaluwarsa tepat 72 jam (3 hari) sejak dibuat berdasarkan waktu server. Jika ditolak, refund langsung; jika tidak ada respons hingga tenggat, refund otomatis seluruh nominal dan biaya kepada pengirim, termasuk saat kedua pemain offline. Reset kuota harian pukul 00:00 WIB (Asia/Jakarta) tidak membatalkan pending atau mengubah tenggat. Tolak penerimaan setelah tenggat; gunakan transaksi atomik/idempotent dan pemroses expiry terjadwal yang kompatibel dengan paket gratis, dengan recovery saat gangguan. Notifikasi SISTEM XMS kepada kedua pihak dan countdown berdasarkan waktu server. Uji lintas tengah malam, batas 72 jam, offline, retry dan race accept/refund.


Acuan aktif: MASTER-PROMPT-V1.md, kemampuan terpadu pada setiap domain. Tidak ada registri usulan terpisah.
