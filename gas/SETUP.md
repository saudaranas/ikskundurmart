# Cara pasang backend (Google Sheet + Apps Script)

Backend kedai ini ialah **Google Sheet** + **Google Apps Script**. Semua produk, pesanan, jualan kaunter dan tetapan disimpan dalam Sheet. Gambar produk, QR dan bukti bayaran disimpan dalam Google Drive akaun yang sama.

Masa: lebih kurang 15 minit. Guna akaun Google milik kedai (bukan akaun peribadi pekerja).

---

## 1. Cipta Google Sheet

1. Buka https://sheets.new (log masuk akaun Google kedai).
2. Namakan fail, contoh: **IKS Kundur Mart – Data**.
3. Tidak perlu cipta tab. Skrip akan cipta tab `Produk`, `Pesanan`, `Jualan` dan `Tetapan` secara automatik.

## 2. Tampal skrip

1. Dalam Sheet tadi: **Extensions → Apps Script** (Sambungan → Apps Script).
2. Padam semua kod dalam `Code.gs`, kemudian tampal **seluruh isi** fail `gas/Code.gs` dari repo ini.
3. Klik ikon ⚙️ **Project Settings**:
   - **Time zone**: pilih `(GMT+08:00) Kuala Lumpur`.
   - (Pilihan) tanda *Show "appsscript.json" manifest file in editor* dan tampal isi `gas/appsscript.json`.
4. Tekan **Save** (ikon cakera).

## 3. Tetapkan PIN (Script Properties)

PIN **tidak** disimpan dalam kod atau repo.

1. **Project Settings → Script Properties → Add script property**.
2. Tambah dua:

| Property    | Value (contoh)          | Guna                     |
|-------------|-------------------------|--------------------------|
| `ADMIN_PIN` | PIN rahsia admin        | Halaman `/admin/`        |
| `POS_PIN`   | PIN rahsia kaunter      | Halaman `/pos/`          |

3. **Save script properties**.

Guna PIN sekurang-kurangnya 6 digit dan berbeza antara admin dan kaunter. PIN admin juga boleh masuk kaunter. Selepas 8 kali PIN salah, log masuk dikunci 10 minit.

## 4. Beri kebenaran (sekali sahaja)

1. Di editor, pilih fungsi **`uji`** dalam menu atas, tekan **Run**.
2. Google akan minta kebenaran: **Review permissions** → pilih akaun → **Advanced** → **Go to (nama projek) (unsafe)** → **Allow**.
   (Amaran "unsafe" biasa untuk skrip sendiri.)
3. Semak Sheet: tab `Produk`, `Pesanan`, `Jualan`, `Tetapan` sudah wujud. Dua folder baharu juga dicipta dalam Google Drive:
   - *IKS Kundur Mart – Gambar Produk* (dikongsi "sesiapa yang ada pautan" supaya gambar boleh dipapar di laman)
   - *IKS Kundur Mart – Bukti Bayaran* (peribadi, hanya admin boleh lihat melalui `/admin/`)

## 5. Deploy sebagai Web App

1. **Deploy → New deployment**.
2. Klik ⚙️ di sebelah *Select type* → **Web app**.
3. Isi:
   - Description: `IKS Kundur Mart v1`
   - **Execute as: Me** (akaun kedai)
   - **Who has access: Anyone**
4. **Deploy**, kemudian salin **Web app URL** (berakhir dengan `/exec`).

## 6. Sambung ke laman

1. Buka `config.js` di repo GitHub (klik fail → ikon pensel ✏️).
2. Tampal URL tadi:
   ```js
   GAS_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```
3. **Commit changes**. Laman dikemas kini dalam 1–2 minit.

## 7. Isi data pertama di /admin/

Buka `https://ikskundurmart.com/admin/`, masuk dengan `ADMIN_PIN`, kemudian:

1. **Kedai** → isi nombor WhatsApp kedai (format `60123456789`) dan muat naik gambar **DuitNow QR**. Simpan.
2. **Kos pos** → isi kadar Semenanjung dan Sabah/Sarawak/Labuan (kg pertama + setiap kg tambahan), dan had pos percuma jika ada. Simpan.
3. **Produk** → tambah produk (nama, harga, berat dalam gram, stok, kategori, gambar). Selagi tiada produk, laman kedai papar produk *contoh* dan pesanan tidak boleh dibuat.

Kaunter: `https://ikskundurmart.com/pos/` dengan `POS_PIN`.

---

## Kemas kini skrip kemudian

Jika `Code.gs` diubah: tampal kod baharu → **Deploy → Manage deployments** → ✏️ pada deployment sedia ada → *Version*: **New version** → **Deploy**. URL kekal sama, tidak perlu ubah `config.js`.

(Jangan buat *New deployment* setiap kali, nanti URL berubah.)

## Aliran status pesanan

| Status              | Maksud                                   | Stok                    |
|---------------------|------------------------------------------|-------------------------|
| Menunggu Semakan    | Pelanggan dah hantar bukti bayaran       | belum ditolak           |
| Dibayar             | Admin sahkan duit masuk                  | **ditolak**             |
| Dihantar            | Dah pos, no. tracking diisi              | ditolak (jika belum)    |
| Batal               | Dibatalkan                               | dipulangkan jika dah ditolak |

Jualan kaunter menolak stok terus. Stok kosong dalam Sheet = tiada had (tidak dikira).

Laporan harian (admin & kaunter) = pesanan online yang ditanda Dibayar/Dihantar pada tarikh itu + jualan kaunter pada tarikh itu.

## Masalah biasa

- **"PIN belum ditetapkan"** – Script Properties belum diisi (langkah 3).
- **"Sistem belum disambung"** – `GAS_URL` dalam `config.js` masih kosong.
- **Gambar tidak keluar** – pastikan akaun Google dibenarkan berkongsi fail "Anyone with the link" (akaun Workspace syarikat kadang-kadang menyekat).
- **Ubah Sheet secara manual** – boleh, tetapi jangan ubah nama tab atau tajuk lajur baris 1. Jika tab terpadam, tunggu 6 jam atau jalankan `pastikanTab` selepas padam cache (cara mudah: jalankan fungsi `uji` sekali lagi selepas buka semula editor).
- **Ralat lepas ubah kod** – ingat buat *New version* pada deployment sedia ada.

## Nota 8 Dis 2026
- Web app aktif = Version 3 (kod 9446e96). Laporan mingguan/bulanan dikira di pelayar dengan menggabung laporan harian, jadi tak perlu ubah backend.
- AMARAN: kod dalam editor Apps Script (HEAD) ialah salinan v4 yang rosak. Sebelum deploy versi baru, tampal semula gas/Code.gs dan gas/Laporan.gs penuh dari repo ini. Jangan "New version" terus dari editor.
