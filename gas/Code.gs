/* =====================================================================
 * IKS Kundur Mart – Google Apps Script (backend)
 * Tampal fail ini dalam Apps Script yang diikat pada Google Sheet kedai.
 * Lihat gas/SETUP.md untuk langkah penuh.
 *
 * PIN TIDAK disimpan di sini. Tetapkan dalam:
 *   Project Settings → Script Properties
 *     ADMIN_PIN = (PIN admin)
 *     POS_PIN   = (PIN kaunter)
 * ===================================================================== */

const ZON_MASA = 'Asia/Kuala_Lumpur';

/* Tab dan lajur. Tab dicipta automatik jika tiada; lajur yang hilang ditambah di hujung. */
const TAB = {
  Produk:  ['id', 'nama', 'kategori', 'harga', 'berat_g', 'stok', 'aktif', 'gambar', 'keterangan', 'susunan', 'dikemaskini', 'harga_online', 'unit_pakej'],
  Pesanan: ['no', 'tarikh', 'nama', 'telefon', 'alamat', 'poskod', 'negeri', 'zon', 'item', 'berat_g', 'subtotal', 'kos_pos',
            'jumlah', 'bukti', 'status', 'tracking', 'tarikh_bayar', 'stok_ditolak', 'catatan', 'dikemaskini'],
  Jualan:  ['no', 'tarikh', 'item', 'jumlah', 'bayaran', 'tunai', 'baki'],
  Tetapan: ['kunci', 'nilai'],
  Artikel: ['id', 'slug', 'tajuk', 'ringkasan', 'gambar', 'isi', 'terbit', 'tarikh', 'dikemaskini', 'gambar_besar']
};
/* Lajur yang mesti kekal teks (supaya 0 di depan & tarikh tidak diubah oleh Sheets) */
const LAJUR_TEKS = {
  Pesanan: ['no', 'tarikh', 'telefon', 'poskod', 'tracking', 'tarikh_bayar', 'dikemaskini'],
  Jualan: ['no', 'tarikh'],
  Produk: ['id', 'dikemaskini'],
  Tetapan: ['kunci', 'nilai'],
  Artikel: ['id', 'slug', 'tajuk', 'ringkasan', 'gambar', 'isi', 'tarikh', 'dikemaskini', 'gambar_besar']
};

const TETAPAN_ASAL = {
  nama_kedai: 'IKS Kundur',
  whatsapp: '',          // nombor WhatsApp kedai, format 60xxxxxxxxx (diisi dalam /admin/)
  qr_url: '',            // gambar DuitNow QR (dimuat naik dalam /admin/)
  sm_pertama: '8',       // Semenanjung: harga kg pertama (RM)
  sm_tambahan: '3',      // Semenanjung: setiap kg tambahan (RM)
  ss_pertama: '15',      // Sabah/Sarawak/Labuan: kg pertama (RM)
  ss_tambahan: '6',      // Sabah/Sarawak/Labuan: setiap kg tambahan (RM)
  pos_percuma: '0'       // pos percuma jika subtotal ≥ nilai ini (0 = tiada)
};
const TETAPAN_AWAM = ['nama_kedai', 'whatsapp', 'qr_url', 'sm_pertama', 'sm_tambahan', 'ss_pertama', 'ss_tambahan', 'pos_percuma'];

const NEGERI = ['Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis', 'Pulau Pinang',
  'Selangor', 'Terengganu', 'W.P. Kuala Lumpur', 'W.P. Putrajaya', 'Sabah', 'Sarawak', 'W.P. Labuan'];
const NEGERI_SS = ['Sabah', 'Sarawak', 'W.P. Labuan'];

const STATUS = { SEMAK: 'Menunggu Semakan', BAYAR: 'Dibayar', HANTAR: 'Dihantar', BATAL: 'Batal' };

/* ------------------------------------------------------------------ */
/* Pintu masuk                                                          */
/* ------------------------------------------------------------------ */
function doGet() {
  return keluar({ ok: true, app: 'IKS Kundur Mart', masa: sekarang() });
}

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); }
  catch (x) { return keluar({ ok: false, ralat: 'Permintaan tidak sah.' }); }
  try {
    pastikanTab();
    const f = AKSI[d.action];
    if (!f) throw new Error('Aksi tidak dikenali.');
    return keluar(Object.assign({ ok: true }, f(d) || {}));
  } catch (err) {
    return keluar({ ok: false, ralat: String((err && err.message) || err) });
  }
}

function keluar(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

const AKSI = {
  /* Awam (kedai) */
  produk: aksiProduk,
  slider: () => ({ slider: sliderAktif() }),
  artikel: d => ({ artikel: senaraiArtikel(true, false).slice(0, Math.max(1, Math.min(100, nombor(d.had) || 100))) }),
  artikelSatu: aksiArtikelSatu,
  pesan: aksiPesan,
  /* Admin (perlu pin ADMIN_PIN) */
  aLogin: d => { semakPin(d, ['ADMIN_PIN']); return {}; },
  aProduk: d => { semakPin(d, ['ADMIN_PIN']); return { produk: senaraiProduk(false) }; },
  aProdukSimpan: aksiProdukSimpan,
  aProdukPadam: aksiProdukPadam,
  aGambar: d => { semakPin(d, ['ADMIN_PIN']); return { url: simpanGambarAwam(d.data, d.nama) }; },
  aTetapan: d => { semakPin(d, ['ADMIN_PIN']); return { tetapan: bacaTetapan() }; },
  aTetapanSimpan: aksiTetapanSimpan,
  aSlider: d => { semakPin(d, ['ADMIN_PIN']); return { slider: bacaSlider() }; },
  aSliderSimpan: aksiSliderSimpan,
  aArtikel: d => { semakPin(d, ['ADMIN_PIN']); return { artikel: senaraiArtikel(false, true) }; },
  aArtikelSimpan: aksiArtikelSimpan,
  aArtikelPadam: aksiArtikelPadam,
  aPesanan: aksiPesanan,
  aBukti: aksiBukti,
  aStatus: aksiStatus,
  aLaporan: d => { semakPin(d, ['ADMIN_PIN']); return laporan(d.tarikh, d.tempoh); },
  /* Kaunter (perlu pin POS_PIN; PIN admin juga diterima) */
  kLogin: d => { semakPin(d, ['POS_PIN', 'ADMIN_PIN']); return { produk: senaraiProduk(true), tetapan: { nama_kedai: bacaTetapan().nama_kedai } }; },
  kJual: aksiJual,
  kLaporan: d => { semakPin(d, ['POS_PIN', 'ADMIN_PIN']); return laporan(d.tarikh, d.tempoh); }
};

/* ------------------------------------------------------------------ */
/* Sheet: cipta tab automatik + baca/tulis                              */
/* ------------------------------------------------------------------ */
function ss() { return SpreadsheetApp.getActiveSpreadsheet(); }

/** Boleh juga dijalankan manual dari editor (pilih pastikanTab → Run) */
/** Kunci cache berubah bila senarai lajur TAB berubah, supaya lajur baru ditambah serta-merta. */
function kunciTab() { return 'tab_ok_' + JSON.stringify(TAB).length; }

function pastikanTab() {
  const cache = CacheService.getScriptCache();
  if (cache.get(kunciTab())) return;
  const book = ss();
  Object.keys(TAB).forEach(nama => {
    let sh = book.getSheetByName(nama);
    if (!sh) sh = book.insertSheet(nama);
    const mahu = TAB[nama];
    const lastCol = sh.getLastColumn();
    let ada = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
    if (!ada.filter(String).length) {
      sh.getRange(1, 1, 1, mahu.length).setValues([mahu]).setFontWeight('bold');
      sh.setFrozenRows(1);
      ada = mahu.slice();
    } else {
      const hilang = mahu.filter(k => ada.indexOf(k) < 0);
      if (hilang.length) {
        sh.getRange(1, ada.length + 1, 1, hilang.length).setValues([hilang]).setFontWeight('bold');
        ada = ada.concat(hilang);
      }
    }
    (LAJUR_TEKS[nama] || []).forEach(k => {
      const c = ada.indexOf(k) + 1;
      if (c > 0) sh.getRange(2, c, sh.getMaxRows() - 1, 1).setNumberFormat('@');
    });
  });
  // Isi tetapan asal yang belum ada
  const t = book.getSheetByName('Tetapan');
  const sedia = t.getLastRow() > 1 ? t.getRange(2, 1, t.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
  const baru = Object.keys(TETAPAN_ASAL).filter(k => sedia.indexOf(k) < 0).map(k => [k, String(TETAPAN_ASAL[k])]);
  if (baru.length) t.getRange(t.getLastRow() + 1, 1, baru.length, 2).setNumberFormat('@').setValues(baru);
  // Padam Sheet1 kosong jika ada
  const s1 = book.getSheetByName('Sheet1') || book.getSheetByName('Helaian1');
  if (s1 && s1.getLastRow() === 0 && book.getSheets().length > 1) book.deleteSheet(s1);
  cache.put(kunciTab(), '1', 21600);
}

function tajuk(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String); }

function nilaiSel(v) {
  if (v instanceof Date) return Utilities.formatDate(v, ZON_MASA, 'yyyy-MM-dd HH:mm:ss');
  return v;
}

/** Baca semua baris → [{lajur: nilai, _baris: n}] */
function baca(nama) {
  const sh = ss().getSheetByName(nama);
  const h = tajuk(sh);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, h.length).getValues().map((r, i) => {
    const o = { _baris: i + 2 };
    h.forEach((k, j) => { if (k) o[k] = nilaiSel(r[j]); });
    return o;
  });
}

function keBaris(h, o) { return h.map(k => (o[k] === undefined || o[k] === null) ? '' : o[k]); }

function tambah(nama, o) {
  const sh = ss().getSheetByName(nama);
  sh.appendRow(keBaris(tajuk(sh), o));
}

function kemaskini(nama, baris, o) {
  const sh = ss().getSheetByName(nama);
  const h = tajuk(sh);
  const lama = sh.getRange(baris, 1, 1, h.length).getValues()[0];
  const r = h.map((k, j) => (k in o) ? o[k] : nilaiSel(lama[j]));
  sh.getRange(baris, 1, 1, h.length).setValues([r]);
}

function sekarang() { return Utilities.formatDate(new Date(), ZON_MASA, 'yyyy-MM-dd HH:mm:ss'); }
function hariIni() { return Utilities.formatDate(new Date(), ZON_MASA, 'yyyy-MM-dd'); }
function nombor(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function bundar(n) { return Math.round(n * 100) / 100; }
function kunci() { const l = LockService.getScriptLock(); l.waitLock(25000); return l; }

/* ------------------------------------------------------------------ */
/* PIN                                                                  */
/* ------------------------------------------------------------------ */
function semakPin(d, kunciPin) {
  const cache = CacheService.getScriptCache();
  const gagal = Number(cache.get('pin_gagal') || 0);
  if (gagal >= 8) throw new Error('Terlalu banyak cubaan PIN salah. Cuba lagi selepas 10 minit.');
  const props = PropertiesService.getScriptProperties();
  const sah = kunciPin.map(k => props.getProperty(k)).filter(Boolean);
  if (!sah.length) throw new Error('PIN belum ditetapkan. Tetapkan ' + kunciPin[0] + ' dalam Script Properties.');
  const pin = String(d.pin || '').trim();
  if (!pin || sah.indexOf(pin) < 0) {
    cache.put('pin_gagal', String(gagal + 1), 600);
    throw new Error('PIN salah.');
  }
}

/* ------------------------------------------------------------------ */
/* Tetapan                                                              */
/* ------------------------------------------------------------------ */
function bacaTetapan() {
  const t = Object.assign({}, TETAPAN_ASAL);
  baca('Tetapan').forEach(r => { if (r.kunci) t[r.kunci] = String(r.nilai); });
  return t;
}

function aksiTetapanSimpan(d) {
  semakPin(d, ['ADMIN_PIN']);
  const masuk = d.tetapan || {};
  const lock = kunci();
  try {
    const rows = baca('Tetapan');
    Object.keys(TETAPAN_ASAL).forEach(k => {
      if (!(k in masuk)) return;
      let v = String(masuk[k] == null ? '' : masuk[k]).trim();
      if (k === 'whatsapp') { v = v.replace(/\D/g, ''); if (v.indexOf('0') === 0) v = '6' + v; }
      if (['sm_pertama', 'sm_tambahan', 'ss_pertama', 'ss_tambahan', 'pos_percuma'].indexOf(k) >= 0) {
        const n = Number(v);
        if (!isFinite(n) || n < 0) throw new Error('Nilai tidak sah untuk ' + k + '.');
        v = String(bundar(n));
      }
      const r = rows.filter(x => x.kunci === k)[0];
      if (r) kemaskini('Tetapan', r._baris, { nilai: v });
      else tambah('Tetapan', { kunci: k, nilai: v });
    });
  } finally { lock.releaseLock(); }
  return { tetapan: bacaTetapan() };
}

function tetapanAwam(t) {
  const o = {};
  TETAPAN_AWAM.forEach(k => { o[k] = t[k]; });
  return o;
}

/* ------------------------------------------------------------------ */
/* Produk                                                               */
/* ------------------------------------------------------------------ */
function aktifkah(v) {
  const s = String(v).toLowerCase().trim();
  return !(s === 'false' || s === 'tidak' || s === '0' || s === 'no');
}

function bersihProduk(r) {
  return {
    id: String(r.id), nama: String(r.nama || ''), kategori: String(r.kategori || ''),
    harga: nombor(r.harga), berat_g: nombor(r.berat_g),
    harga_online: r.harga_online === '' || r.harga_online == null ? '' : nombor(r.harga_online),
    unit_pakej: unitPakej(r),
    stok: r.stok === '' || r.stok === null ? '' : nombor(r.stok),
    aktif: aktifkah(r.aktif), gambar: String(r.gambar || ''), keterangan: String(r.keterangan || ''),
    susunan: r.susunan === '' ? 999 : nombor(r.susunan)
  };
}

function senaraiProduk(aktifSahaja) {
  return baca('Produk').filter(r => r.id && r.nama).map(bersihProduk)
    .filter(p => !aktifSahaja || p.aktif)
    .sort((a, b) => (a.susunan - b.susunan) || a.nama.localeCompare(b.nama));
}

function aksiProduk() {
  return { produk: senaraiProduk(true), tetapan: tetapanAwam(bacaTetapan()), slider: sliderAktif(), artikel: senaraiArtikel(true, false).slice(0, 12) };
}

/* ------------------------------------------------------------------ */
/* Slider (hero kedai) – disimpan sebagai JSON dalam tab Tetapan,       */
/* kunci "slider". Kosong = kedai guna slaid lalai.                     */
/* ------------------------------------------------------------------ */
const SLIDER_MAKS = 8;
const SLIDER_WARNA = ['gula', 'pandan', 'santan'];

function teksBersih(v, maks) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maks);
}

/** Pautan dibenarkan: kosong, #bahagian (cth #produk, #p=ID), laluan laman (cth /#produk, /artikel/?a=slug) atau https://… */
function pautanBersih(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return '';
  if (/^#[\w\-=.]{0,80}$/.test(s)) return s;
  if (/^\/(?!\/)[\w\-\/=.?&#%]{0,120}$/.test(s)) return s;
  if (/^https:\/\/[^\s"'<>\\]{1,490}$/.test(s)) return s;
  return null;
}

function bersihSlaid(x, i) {
  x = x || {};
  const gambar = String(x.gambar || '').trim();
  if (gambar && !/^https:\/\/[^\s"'<>\\()]{1,490}$/.test(gambar)) throw new Error('Slaid ' + (i + 1) + ': URL gambar mesti bermula https://');
  // Poster telefon 4:5 (pilihan). Gambar komputer 16:9 kekal dalam "gambar".
  const gambarMobile = String(x.gambar_mobile || '').trim();
  if (gambarMobile && !/^https:\/\/[^\s"'<>\\()]{1,490}$/.test(gambarMobile)) throw new Error('Slaid ' + (i + 1) + ': URL poster telefon mesti bermula https://');
  const pautan = pautanBersih(x.pautan);
  if (pautan === null) throw new Error('Slaid ' + (i + 1) + ': pautan mesti bermula / (cth /#produk), # atau https://');
  const o = {
    id: teksBersih(x.id, 20).replace(/[^\w\-]/g, '') || ('s' + Date.now().toString(36) + i),
    gambar: gambar,
    gambar_mobile: gambar ? gambarMobile : '',
    tajuk: teksBersih(x.tajuk, 80),
    subtajuk: teksBersih(x.subtajuk, 160),
    butang: teksBersih(x.butang, 30),
    pautan: pautan,
    warna: SLIDER_WARNA.indexOf(x.warna) >= 0 ? x.warna : 'gula',
    aktif: x.aktif !== false && aktifkah(x.aktif)
  };
  if (!o.tajuk && !o.gambar) throw new Error('Slaid ' + (i + 1) + ': isi tajuk atau gambar.');
  if (o.butang && !o.pautan) o.pautan = '#produk';
  return o;
}

function bacaSlider() {
  const s = bacaTetapan().slider;
  if (!s) return [];
  try {
    const a = JSON.parse(s);
    if (!Array.isArray(a)) return [];
    const out = [];
    a.slice(0, SLIDER_MAKS).forEach((x, i) => { try { out.push(bersihSlaid(x, i)); } catch (e) {} });
    return out;
  } catch (e) { return []; }
}

function sliderAktif() { return bacaSlider().filter(x => x.aktif); }

function aksiSliderSimpan(d) {
  semakPin(d, ['ADMIN_PIN']);
  const masuk = d.slider;
  if (!Array.isArray(masuk)) throw new Error('Data slider tidak sah.');
  if (masuk.length > SLIDER_MAKS) throw new Error('Maksimum ' + SLIDER_MAKS + ' slaid.');
  const bersih = masuk.map(bersihSlaid);
  const json = JSON.stringify(bersih);
  if (json.length > 40000) throw new Error('Data slider terlalu panjang.');
  const lock = kunci();
  try {
    const r = baca('Tetapan').filter(x => x.kunci === 'slider')[0];
    if (r) kemaskini('Tetapan', r._baris, { nilai: json });
    else tambah('Tetapan', { kunci: 'slider', nilai: json });
  } finally { lock.releaseLock(); }
  return { slider: bacaSlider() };
}

function aksiProdukSimpan(d) {
  semakPin(d, ['ADMIN_PIN']);
  const p = d.produk || {};
  const nama = String(p.nama || '').trim();
  if (!nama) throw new Error('Nama produk wajib diisi.');
  const harga = Number(p.harga);
  if (!isFinite(harga) || harga < 0) throw new Error('Harga tidak sah.');
  let hargaOnline = String(p.harga_online == null ? '' : p.harga_online).trim();
  if (hargaOnline !== '') { hargaOnline = Number(hargaOnline); if (!isFinite(hargaOnline) || hargaOnline < 0) throw new Error('Harga online tidak sah.'); hargaOnline = bundar(hargaOnline); }
  let pakej = String(p.unit_pakej == null ? '' : p.unit_pakej).trim();
  if (pakej !== '') { pakej = Math.floor(Number(pakej)); if (!isFinite(pakej) || pakej < 2) throw new Error('Unit pakej mesti 2 atau lebih, atau kosong.'); }
  const berat = Number(p.berat_g);
  if (!isFinite(berat) || berat < 0) throw new Error('Berat tidak sah.');
  let stok = String(p.stok == null ? '' : p.stok).trim();
  if (stok !== '') { stok = Math.floor(Number(stok)); if (!isFinite(stok) || stok < 0) throw new Error('Stok tidak sah.'); }
  const o = {
    nama: nama, kategori: String(p.kategori || '').trim(), harga: bundar(harga), harga_online: hargaOnline, unit_pakej: pakej, berat_g: Math.round(berat),
    stok: stok, aktif: p.aktif === false ? 'TIDAK' : 'YA', gambar: String(p.gambar || '').trim(),
    keterangan: String(p.keterangan || '').trim(), susunan: p.susunan === '' || p.susunan == null ? '' : nombor(p.susunan),
    dikemaskini: sekarang()
  };
  const lock = kunci();
  try {
    const sedia = p.id ? baca('Produk').filter(r => String(r.id) === String(p.id))[0] : null;
    if (sedia) { kemaskini('Produk', sedia._baris, o); o.id = String(p.id); }
    else { o.id = 'P' + Date.now().toString(36).toUpperCase(); tambah('Produk', o); }
  } finally { lock.releaseLock(); }
  return { produk: senaraiProduk(false) };
}

function aksiProdukPadam(d) {
  semakPin(d, ['ADMIN_PIN']);
  const lock = kunci();
  try {
    const r = baca('Produk').filter(x => String(x.id) === String(d.id))[0];
    if (!r) throw new Error('Produk tidak dijumpai.');
    ss().getSheetByName('Produk').deleteRow(r._baris);
  } finally { lock.releaseLock(); }
  return { produk: senaraiProduk(false) };
}

/** Tolak (tanda = 1) atau pulangkan (tanda = -1) stok. Stok kosong = tidak dikira. */
function ubahStok(item, tanda) {
  const rows = baca('Produk');
  item.forEach(it => {
    const r = rows.filter(x => String(x.id) === String(it.id))[0];
    if (!r || r.stok === '' || r.stok === null) return;
    const baru = Math.max(0, nombor(r.stok) - tanda * nombor(it.qty));
    kemaskini('Produk', r._baris, { stok: baru });
    r.stok = baru;
  });
}

/* ------------------------------------------------------------------ */
/* Artikel – isi disimpan sebagai Markdown terhad (dipapar selamat     */
/* oleh artikel-md.js; HTML mentah tidak dipapar).                      */
/* ------------------------------------------------------------------ */
const ARTIKEL_ISI_MAKS = 40000;

/** Isi disimpan sebagai rentetan JSON supaya baris yang bermula "-", "=" atau "+" tidak dibaca sebagai formula oleh Sheets */
function isiKeSel(t) { return JSON.stringify(String(t || '')); }
function isiDariSel(v) {
  const s = String(v == null ? '' : v);
  if (s.charAt(0) === '"') { try { return String(JSON.parse(s)); } catch (e) {} }
  return s;
}

function slugDari(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}

function tarikhArtikel(v) {
  const s = String(v == null ? '' : v).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : '';
}

function bersihArtikel(r, denganIsi) {
  const o = {
    id: String(r.id), slug: String(r.slug || ''), tajuk: String(r.tajuk || ''), ringkasan: String(r.ringkasan || ''),
    gambar: /^https:\/\//.test(String(r.gambar || '')) ? String(r.gambar) : '',
    gambar_besar: /^https:\/\//.test(String(r.gambar_besar || '')) ? String(r.gambar_besar) : '',
    terbit: r.terbit === true || String(r.terbit).toLowerCase() === 'true' || String(r.terbit) === '1' || String(r.terbit).toLowerCase() === 'ya',
    tarikh: tarikhArtikel(r.tarikh)
  };
  if (denganIsi) o.isi = isiDariSel(r.isi);
  return o;
}

function senaraiArtikel(terbitSahaja, denganIsi) {
  return baca('Artikel').filter(r => r.id && r.slug && r.tajuk).map(r => bersihArtikel(r, denganIsi))
    .filter(a => !terbitSahaja || a.terbit)
    .sort((a, b) => (b.tarikh || '').localeCompare(a.tarikh || '') || a.tajuk.localeCompare(b.tajuk));
}

function aksiArtikelSatu(d) {
  const slug = String(d.slug || '').toLowerCase().slice(0, 80);
  const r = baca('Artikel').filter(x => String(x.slug) === slug)[0];
  const a = r ? bersihArtikel(r, true) : null;
  if (!a || !a.terbit) throw new Error('Artikel tidak dijumpai.');
  return { artikel: a };
}

function aksiArtikelSimpan(d) {
  semakPin(d, ['ADMIN_PIN']);
  const m = d.artikel || {};
  const tajuk = teksBersih(m.tajuk, 120);
  if (!tajuk) throw new Error('Tajuk artikel diperlukan.');
  const gambar = String(m.gambar || '').trim();
  if (gambar && !/^https:\/\/[^\s"'<>\\()]{1,490}$/.test(gambar)) throw new Error('URL gambar kad mesti bermula https://');
  const gambarBesar = String(m.gambar_besar || '').trim();
  if (gambarBesar && !/^https:\/\/[^\s"'<>\\()]{1,490}$/.test(gambarBesar)) throw new Error('URL gambar halaman artikel mesti bermula https://');
  let isi = String(m.isi == null ? '' : m.isi).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  if (isi.length > ARTIKEL_ISI_MAKS) throw new Error('Isi artikel terlalu panjang (maksimum ' + ARTIKEL_ISI_MAKS + ' aksara).');
  const tarikh = tarikhArtikel(m.tarikh) || hariIni();
  const terbit = m.terbit === true || m.terbit === 'true';
  const lock = kunci();
  try {
    const rows = baca('Artikel');
    const id = String(m.id || '');
    const r = id ? rows.filter(x => String(x.id) === id)[0] : null;
    if (id && !r) throw new Error('Artikel tidak dijumpai. Muat semula halaman.');
    let slug = slugDari(m.slug) || slugDari(tajuk) || ('artikel-' + Date.now().toString(36));
    const guna = rows.filter(x => x !== r).map(x => String(x.slug));
    let asal = slug, n = 2;
    while (guna.indexOf(slug) >= 0) slug = asal.slice(0, 75) + '-' + (n++);
    const o = { slug: slug, tajuk: tajuk, ringkasan: teksBersih(m.ringkasan, 300), gambar: gambar, gambar_besar: gambarBesar,
      isi: isiKeSel(isi), terbit: terbit ? 'TRUE' : 'FALSE', tarikh: tarikh, dikemaskini: sekarang() };
    if (r) kemaskini('Artikel', r._baris, o);
    else tambah('Artikel', Object.assign({ id: 'A' + Date.now().toString(36).toUpperCase() }, o));
  } finally { lock.releaseLock(); }
  return { artikel: senaraiArtikel(false, true) };
}

function aksiArtikelPadam(d) {
  semakPin(d, ['ADMIN_PIN']);
  const lock = kunci();
  try {
    const r = baca('Artikel').filter(x => String(x.id) === String(d.id || ''))[0];
    if (!r) throw new Error('Artikel tidak dijumpai.');
    ss().getSheetByName('Artikel').deleteRow(r._baris);
  } finally { lock.releaseLock(); }
  return { artikel: senaraiArtikel(false, true) };
}

/* ------------------------------------------------------------------ */
/* Gambar (Google Drive)                                                */
/* ------------------------------------------------------------------ */
function folder(namaProp, namaFolder) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty(namaProp);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder(namaFolder);
  props.setProperty(namaProp, f.getId());
  return f;
}

function blobDariData(data, nama) {
  const m = String(data || '').match(/^data:(image\/(png|jpe?g|webp|gif));base64,(.+)$/);
  if (!m) throw new Error('Fail gambar tidak sah (guna JPG/PNG/WEBP).');
  if (m[3].length > 6000000) throw new Error('Gambar terlalu besar. Cuba gambar lain.');
  const ext = m[2] === 'jpeg' ? 'jpg' : m[2];
  return Utilities.newBlob(Utilities.base64Decode(m[3]), m[1], (nama || 'gambar') + '.' + ext);
}

/** Gambar produk / QR: dikongsi "sesiapa yang ada pautan" supaya boleh dipapar di laman. */
function simpanGambarAwam(data, nama) {
  const f = folder('FOLDER_GAMBAR', 'IKS Kundur Mart – Gambar Produk');
  const fail = f.createFile(blobDariData(data, String(nama || 'gambar').replace(/[^\w\- ]/g, '').slice(0, 40) + '-' + Date.now()));
  try { fail.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (e) { throw new Error('Gambar disimpan tetapi tidak dapat dikongsi secara awam. Semak tetapan perkongsian Google Drive.'); }
  return 'https://lh3.googleusercontent.com/d/' + fail.getId();
}

/** Bukti bayaran: PERIBADI (tidak dikongsi). Admin lihat melalui aBukti. */
function simpanBukti(data, no) {
  const f = folder('FOLDER_BUKTI', 'IKS Kundur Mart – Bukti Bayaran');
  const fail = f.createFile(blobDariData(data, 'bukti-' + no));
  return 'https://drive.google.com/file/d/' + fail.getId() + '/view';
}

/* ------------------------------------------------------------------ */
/* Pos                                                                  */
/* ------------------------------------------------------------------ */
function zonNegeri(negeri) { return NEGERI_SS.indexOf(negeri) >= 0 ? 'ss' : 'sm'; }

function kiraPos(beratG, subtotal, negeri, t) {
  const percuma = nombor(t.pos_percuma);
  if (percuma > 0 && subtotal >= percuma) return 0;
  if (beratG <= 0) return 0;
  const zon = zonNegeri(negeri);
  const kg = Math.max(1, Math.ceil(beratG / 1000));
  return bundar(nombor(t[zon + '_pertama']) + (kg - 1) * nombor(t[zon + '_tambahan']));
}

/* ------------------------------------------------------------------ */
/* Pesanan online                                                       */
/* ------------------------------------------------------------------ */
function noSeterusnya(tab, awalan) {
  const pre = awalan + Utilities.formatDate(new Date(), ZON_MASA, 'yyMMdd') + '-';
  let max = 0;
  baca(tab).forEach(r => {
    const s = String(r.no || '');
    if (s.indexOf(pre) === 0) max = Math.max(max, Number(s.slice(pre.length)) || 0);
  });
  return pre + ('00' + (max + 1)).slice(-3);
}

/** Unit pakej: kosong = tiada pakej; 2 ke atas = setiap N unit produk sama dikira ikut harga kedai. */
function unitPakej(p) {
  const n = Math.floor(Number(p.unit_pakej));
  return p.unit_pakej === '' || p.unit_pakej == null || !isFinite(n) || n < 2 ? '' : n;
}
/** Harga online: 1 unit ikut harga online (atau harga kedai jika kosong); jika ada unit pakej N, setiap N unit = N x harga kedai. */
function jumlahOnline(p, qty) {
  const satu = p.harga_online === '' || p.harga_online == null ? p.harga : p.harga_online;
  const n = unitPakej(p);
  if (!n) return bundar(qty * satu);
  return bundar(Math.floor(qty / n) * n * p.harga + (qty % n) * satu);
}

/** Kira item daripada harga dalam Sheet (harga dari pelayar tidak dipercayai). online=true guna harga online. */
function kiraItem(senarai, semakStok, online) {
  if (!Array.isArray(senarai) || !senarai.length) throw new Error('Troli kosong.');
  if (senarai.length > 60) throw new Error('Terlalu banyak item.');
  const peta = {};
  senaraiProduk(false).forEach(p => { peta[p.id] = p; });
  const item = []; let subtotal = 0, berat = 0;
  senarai.forEach(x => {
    const p = peta[String(x.id)];
    const qty = Math.floor(Number(x.qty));
    if (!p || !p.aktif) throw new Error('Ada produk dalam troli yang sudah tiada. Sila muat semula halaman.');
    if (!(qty >= 1 && qty <= 999)) throw new Error('Kuantiti tidak sah untuk ' + p.nama + '.');
    if (semakStok && p.stok !== '' && p.stok < qty) {
      throw new Error(p.stok > 0 ? 'Stok ' + p.nama + ' tinggal ' + p.stok + ' sahaja.' : p.nama + ' sudah habis stok.');
    }
    const baris = online ? jumlahOnline(p, qty) : bundar(p.harga * qty);
    item.push({ id: p.id, nama: p.nama, harga: baris / qty, qty: qty, berat_g: p.berat_g });
    subtotal += baris; berat += p.berat_g * qty;
  });
  return { item: item, subtotal: bundar(subtotal), berat: berat };
}

function aksiPesan(d) {
  const c = d.pelanggan || {};
  const nama = String(c.nama || '').trim().slice(0, 80);
  const telefon = String(c.telefon || '').replace(/[^\d+]/g, '');
  const alamat = String(c.alamat || '').trim().slice(0, 300);
  const poskod = String(c.poskod || '').trim();
  const negeri = String(c.negeri || '');
  if (nama.length < 2) throw new Error('Sila isi nama penuh.');
  if (!/^\+?\d{9,13}$/.test(telefon)) throw new Error('Nombor telefon tidak sah.');
  if (alamat.length < 8) throw new Error('Sila isi alamat penuh.');
  if (!/^\d{5}$/.test(poskod)) throw new Error('Poskod mesti 5 digit.');
  if (NEGERI.indexOf(negeri) < 0) throw new Error('Sila pilih negeri.');
  if (!d.bukti) throw new Error('Sila muat naik bukti bayaran.');

  const lock = kunci();
  try {
    const t = bacaTetapan();
    const k = kiraItem(d.item, true, true);
    const kos = kiraPos(k.berat, k.subtotal, negeri, t);
    const jumlah = bundar(k.subtotal + kos);
    if (d.jumlahDijangka != null && Math.abs(Number(d.jumlahDijangka) - jumlah) > 0.009) {
      throw new Error('Harga atau kos pos telah berubah (jumlah baharu ' + 'RM' + jumlah.toFixed(2) + '). Sila muat semula halaman dan semak semula.');
    }
    const no = noSeterusnya('Pesanan', 'IKS');
    const bukti = simpanBukti(d.bukti, no);
    tambah('Pesanan', {
      no: no, tarikh: sekarang(), nama: nama, telefon: telefon, alamat: alamat, poskod: poskod, negeri: negeri,
      zon: zonNegeri(negeri) === 'ss' ? 'Sabah/Sarawak/Labuan' : 'Semenanjung',
      item: JSON.stringify(k.item.map(i => ({ id: i.id, nama: i.nama, harga: i.harga, qty: i.qty }))),
      berat_g: k.berat, subtotal: k.subtotal, kos_pos: kos, jumlah: jumlah, bukti: bukti,
      status: STATUS.SEMAK, tracking: '', tarikh_bayar: '', stok_ditolak: '', catatan: String(d.catatan || '').slice(0, 300),
      dikemaskini: sekarang()
    });
    return { no: no, item: k.item, subtotal: k.subtotal, kos_pos: kos, jumlah: jumlah };
  } finally { lock.releaseLock(); }
}

function bacaItem(s) { try { return JSON.parse(s || '[]'); } catch (e) { return []; } }

function aksiPesanan(d) {
  semakPin(d, ['ADMIN_PIN']);
  let rows = baca('Pesanan').filter(r => r.no);
  if (d.status) rows = rows.filter(r => r.status === d.status);
  rows.reverse();
  return {
    pesanan: rows.slice(0, Number(d.had) || 150).map(r => ({
      no: r.no, tarikh: r.tarikh, nama: r.nama, telefon: String(r.telefon), alamat: r.alamat, poskod: String(r.poskod),
      negeri: r.negeri, zon: r.zon, item: bacaItem(r.item), berat_g: nombor(r.berat_g), subtotal: nombor(r.subtotal),
      kos_pos: nombor(r.kos_pos), jumlah: nombor(r.jumlah), ada_bukti: !!r.bukti, status: r.status, tracking: String(r.tracking || ''),
      tarikh_bayar: r.tarikh_bayar, catatan: r.catatan
    }))
  };
}

function aksiBukti(d) {
  semakPin(d, ['ADMIN_PIN']);
  const r = baca('Pesanan').filter(x => x.no === d.no)[0];
  if (!r || !r.bukti) throw new Error('Bukti tidak dijumpai.');
  const m = String(r.bukti).match(/\/d\/([\w-]+)/);
  if (!m) throw new Error('Pautan bukti tidak sah.');
  const blob = DriveApp.getFileById(m[1]).getBlob();
  return { data: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()), pautan: r.bukti };
}

function aksiStatus(d) {
  semakPin(d, ['ADMIN_PIN']);
  const status = String(d.status || '');
  if ([STATUS.SEMAK, STATUS.BAYAR, STATUS.HANTAR, STATUS.BATAL].indexOf(status) < 0) throw new Error('Status tidak sah.');
  const lock = kunci();
  try {
    const r = baca('Pesanan').filter(x => x.no === d.no)[0];
    if (!r) throw new Error('Pesanan tidak dijumpai.');
    const o = { status: status, dikemaskini: sekarang() };
    const ditolak = String(r.stok_ditolak) === 'YA';
    const item = bacaItem(r.item);
    if ((status === STATUS.BAYAR || status === STATUS.HANTAR) && !ditolak) {
      ubahStok(item, 1); o.stok_ditolak = 'YA';
      if (!r.tarikh_bayar) o.tarikh_bayar = sekarang();
    }
    if ((status === STATUS.BATAL || status === STATUS.SEMAK) && ditolak) {
      ubahStok(item, -1); o.stok_ditolak = '';
      o.tarikh_bayar = '';
    }
    if (status === STATUS.HANTAR) o.tracking = String(d.tracking || r.tracking || '').trim().slice(0, 60);
    kemaskini('Pesanan', r._baris, o);
  } finally { lock.releaseLock(); }
  return aksiPesanan({ pin: d.pin, status: d.tapis || '' });
}

/* ------------------------------------------------------------------ */
/* Kaunter (POS)                                                        */
/* ------------------------------------------------------------------ */
function aksiJual(d) {
  semakPin(d, ['POS_PIN', 'ADMIN_PIN']);
  const bayaran = d.bayaran === 'QR' ? 'QR' : 'Tunai';
  const lock = kunci();
  try {
    const k = kiraItem(d.item, false); // jualan kaunter: barang sudah di tangan, tidak disekat oleh stok dalam Sheet
    const jumlah = k.subtotal;
    let tunai = '', baki = '';
    if (bayaran === 'Tunai') {
      tunai = bundar(nombor(d.tunai) || jumlah);
      if (tunai < jumlah) throw new Error('Tunai diterima kurang daripada jumlah.');
      baki = bundar(tunai - jumlah);
    }
    const no = noSeterusnya('Jualan', 'K');
    const masa = sekarang();
    tambah('Jualan', {
      no: no, tarikh: masa, item: JSON.stringify(k.item.map(i => ({ id: i.id, nama: i.nama, harga: i.harga, qty: i.qty }))),
      jumlah: jumlah, bayaran: bayaran, tunai: tunai, baki: baki
    });
    ubahStok(k.item, 1);
    return { no: no, tarikh: masa, item: k.item, jumlah: jumlah, bayaran: bayaran, tunai: tunai, baki: baki, nama_kedai: bacaTetapan().nama_kedai };
  } finally { lock.releaseLock(); }
}

/* ------------------------------------------------------------------ */
/* Laporan harian: pesanan online yang dibayar + jualan kaunter         */
/* ------------------------------------------------------------------ */
function laporanLama(tarikh) {
  const hari = /^\d{4}-\d{2}-\d{2}$/.test(String(tarikh || '')) ? String(tarikh) : hariIni();
  const ikutItem = {};
  const tambahItem = (item, saluran) => item.forEach(i => {
    const k = i.nama;
    if (!ikutItem[k]) ikutItem[k] = { nama: k, online: 0, kaunter: 0, jumlah: 0 };
    ikutItem[k][saluran] += nombor(i.qty);
    ikutItem[k].jumlah += nombor(i.qty) * nombor(i.harga);
  });

  const online = baca('Pesanan').filter(r =>
    (r.status === STATUS.BAYAR || r.status === STATUS.HANTAR) && String(r.tarikh_bayar).slice(0, 10) === hari);
  const on = { bil: online.length, barang: 0, pos: 0, jumlah: 0 };
  online.forEach(r => {
    on.barang += nombor(r.subtotal); on.pos += nombor(r.kos_pos); on.jumlah += nombor(r.jumlah);
    tambahItem(bacaItem(r.item), 'online');
  });

  const jualan = baca('Jualan').filter(r => String(r.tarikh).slice(0, 10) === hari);
  const ka = { bil: jualan.length, tunai: 0, qr: 0, jumlah: 0 };
  jualan.forEach(r => {
    const j = nombor(r.jumlah);
    ka.jumlah += j; if (r.bayaran === 'QR') ka.qr += j; else ka.tunai += j;
    tambahItem(bacaItem(r.item), 'kaunter');
  });

  [on, ka].forEach(o => Object.keys(o).forEach(k => { if (k !== 'bil') o[k] = bundar(o[k]); }));
  const item = Object.keys(ikutItem).map(k => ikutItem[k]);
  item.forEach(i => { i.jumlah = bundar(i.jumlah); });
  item.sort((a, b) => b.jumlah - a.jumlah);
  return {
    tarikh: hari, online: on, kaunter: ka, item: item,
    jumlah_besar: bundar(on.jumlah + ka.jumlah),
    senarai_online: online.map(r => ({ no: r.no, nama: r.nama, jumlah: nombor(r.jumlah), status: r.status })),
    senarai_kaunter: jualan.map(r => ({ no: r.no, masa: String(r.tarikh).slice(11, 16), jumlah: nombor(r.jumlah), bayaran: r.bayaran }))
  };
}

/* Jalankan sekali dari editor untuk beri kebenaran (Sheets + Drive) */
function uji() {
  pastikanTab();
  folder('FOLDER_GAMBAR', 'IKS Kundur Mart – Gambar Produk');
  folder('FOLDER_BUKTI', 'IKS Kundur Mart – Bukti Bayaran');
  Logger.log('OK. Tab: ' + ss().getSheets().map(s => s.getName()).join(', '));
}
