# V156 · T06zj · Workflow probe Android API 36 tanpa artifact

Commit dasar fix `85bf410` sudah dipush ke branch terpisah `hermes-v156-worker-fix`. Workflow native probe kini mengizinkan branch tersebut dan meniadakan upload artifact pada branch fix; setelah commit workflow didorong, pantau satu run Android API 36/WebView dari log Actions. Jalankan probe empat giliran Catur per sesi, buka/tutup berulang, verifikasi IDs, timeout per fase, legalitas, dan termination. Jangan menyatakan Android lulus tanpa run sukses dan log.

Runner `ubuntu-24.04` standar pada repo publik tidak membebankan compute. Akun storage tidak dapat diperiksa; workflow tidak mengupload artifact di branch fix untuk menghindari biaya storage. Workflow signed/upgrade tetap khusus branch kandidat. Setelah hasil, perbarui bukti dan checklist. Jangan merge, ubah Firebase atau rilis.
