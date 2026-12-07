# IKS Kundur Mart

Kedai online + kaunter (POS) untuk **IKS Kundur** (Hj Zubir) – kuih tradisional dari Lot 2454, Jalan Pedas-Linggi, Kg Kundur Hulu, 71400 Pedas, Rembau, Negeri Sembilan. Buka Selasa–Ahad, 10 pagi–5 petang (tutup Isnin).

Laman: https://ikskundurmart.com

## Kandungan

| Laluan       | Fungsi |
|--------------|--------|
| `/`          | Kedai: senarai produk, troli, borang alamat, kos pos automatik, bayar DuitNow QR, muat naik bukti, hantar pesanan, pautan WhatsApp ke kedai |
| `/admin/`    | Admin (PIN): produk, kos pos, tetapan kedai (WhatsApp, QR), pesanan & bukti bayaran, status Dibayar/Dihantar/Batal, laporan harian |
| `/pos/`      | Kaunter (PIN): jualan tunai/QR, resit boleh cetak, laporan harian |
| `/gas/`      | Kod Google Apps Script (backend) + `SETUP.md` |

HTML/CSS/JS biasa, tiada build step. Dihoskan di GitHub Pages; data dalam Google Sheet melalui Google Apps Script.

## Fail

- `config.js` – **GAS_URL** dan maklumat kedai (alamat, waktu). Fungsi kongsi: `api()`, `esc()`, `rm()`, `waLink()`, `kiraPos()`, `toast()`, `buka()/tutup()`.
- `app.js` – logik kedai.
- `panel.js` – log masuk PIN & laporan (admin + POS).
- `admin/admin.js`, `pos/pos.js`
- `style.css` – tema kampung (santan, gula melaka, pandan, songket).
- `gas/Code.gs`, `gas/appsscript.json`, `gas/SETUP.md`

## Pasang

Ikut **[gas/SETUP.md](gas/SETUP.md)**. Ringkasnya:

1. Cipta Google Sheet → Extensions → Apps Script → tampal `gas/Code.gs`.
2. Script Properties: `ADMIN_PIN`, `POS_PIN`.
3. Run `uji` sekali (beri kebenaran) → Deploy Web app (Execute as: Me, Access: Anyone).
4. Tampal URL `/exec` ke `GAS_URL` dalam `config.js`.
5. GitHub: Settings → Pages → Deploy from branch `main` / root. Custom domain `ikskundurmart.com` (fail `CNAME`).
6. Isi WhatsApp, QR, kos pos dan produk di `/admin/`.

Sebelum `GAS_URL` diisi atau sebelum ada produk, kedai memaparkan produk **contoh** dan pesanan tidak boleh dihantar.

## Slider & artikel

- **Slider** (atas laman utama): urus dalam `/admin/` → *Slider* (maks 8 slaid, gambar sendiri, tajuk, ayat kecil, butang). Disimpan dalam tab `Tetapan`, kunci `slider` (JSON). Tiada slaid → 3 slaid lalai dalam `slider.js`.
- **Artikel**: `/admin/` → *Artikel* (Markdown terhad, pratonton langsung). Disimpan dalam tab `Artikel` (dicipta automatik). Laman: `/artikel/` dan `/artikel/?a=slug`. Bahagian Artikel di laman utama disorok sehingga ada artikel diterbitkan.
- Selepas `Code.gs` dikemas kini: Deploy → Manage deployments → Edit (deployment sedia ada) → Version: New version → Deploy. URL kekal.

## Keselamatan

- PIN hanya dalam Script Properties, disemak di pelayan. Tiada PIN atau nombor telefon dalam repo.
- Harga, stok dan kos pos dikira semula di pelayan; jumlah dari pelayar tidak dipercayai.
- Bukti bayaran disimpan peribadi dalam Drive; hanya admin boleh lihat.

## DNS (Namecheap)

Untuk `ikskundurmart.com` di GitHub Pages: rekod A `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; CNAME `www` → `saudaranas.github.io`.
