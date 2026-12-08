/* ============ IKS Kundur Mart – pencetak.js (printer thermal) ============
 * Tiga cara cetak resit:
 *  1. bluetooth : printer thermal BLE, terus dari Chrome (Android / komputer) guna Web Bluetooth + ESC/POS
 *  2. rawbt     : app RawBT di Android (untuk printer Bluetooth biasa / USB yang Chrome tak boleh sambung terus)
 *  3. cetak     : dialog cetak pelayar (printer USB / Wi-Fi di komputer, atau Simpan sebagai PDF)
 * Tetapan disimpan dalam pelayar (localStorage) – setiap peranti kaunter ada tetapan sendiri.
 */
const Pencetak = (() => {
  const KUNCI = 'iks_pencetak';
  const lalai = { kaedah: 'cetak', lebar: 58, auto: false };
  // Servis BLE yang biasa dipakai printer thermal murah (Xprinter, Goojprt, MPT, PT-210, dll.)
  const SERVIS = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455',
    '0000ff00-0000-1000-8000-00805f9b34fb',
    '0000fee7-0000-1000-8000-00805f9b34fb',
    '0000ae30-0000-1000-8000-00805f9b34fb'
  ];
  let peranti = null, ciri = null;

  function tetapan() {
    try { return Object.assign({}, lalai, JSON.parse(localStorage.getItem(KUNCI) || '{}')); } catch (e) { return Object.assign({}, lalai); }
  }
  function simpanTetapan(t) { localStorage.setItem(KUNCI, JSON.stringify(Object.assign(tetapan(), t))); }
  function adaBluetooth() { return !!(navigator.bluetooth && window.isSecureContext); }
  function bersambung() { return !!(peranti && peranti.gatt && peranti.gatt.connected && ciri); }
  function namaPeranti() { return peranti ? (peranti.name || 'Printer') : ''; }

  async function cariCiri(server) {
    const servis = await server.getPrimaryServices();
    for (const s of servis) {
      let senarai = [];
      try { senarai = await s.getCharacteristics(); } catch (e) { continue; }
      for (const c of senarai) if (c.properties.writeWithoutResponse || c.properties.write) return c;
    }
    throw new Error('Printer ini tiada saluran tulis Bluetooth. Cuba kaedah RawBT.');
  }

  async function sambungPeranti(p) {
    peranti = p;
    peranti.addEventListener('gattserverdisconnected', () => { ciri = null; });
    const server = await peranti.gatt.connect();
    ciri = await cariCiri(server);
    return namaPeranti();
  }

  /** Mesti dipanggil dari tekanan butang (syarat pelayar). */
  async function sambung() {
    if (!adaBluetooth()) throw new Error('Pelayar ini tidak sokong Bluetooth. Guna Chrome di Android atau komputer, atau pilih RawBT.');
    const p = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: SERVIS });
    return sambungPeranti(p);
  }

  /** Cuba sambung semula tanpa pilih peranti (Chrome yang sokong getDevices). */
  async function sambungSemula() {
    if (bersambung()) return true;
    if (peranti) { try { await sambungPeranti(peranti); return true; } catch (e) { return false; } }
    if (!adaBluetooth() || !navigator.bluetooth.getDevices) return false;
    try {
      const ada = await navigator.bluetooth.getDevices();
      if (!ada.length) return false;
      await sambungPeranti(ada[0]); return true;
    } catch (e) { return false; }
  }

  async function hantarBluetooth(bait) {
    if (!bersambung() && !(await sambungSemula())) throw new Error('Printer belum disambung. Tekan Sambung printer dulu.');
    const saiz = 120;
    for (let i = 0; i < bait.length; i += saiz) {
      const k = bait.slice(i, i + saiz);
      if (ciri.properties.writeWithoutResponse && ciri.writeValueWithoutResponse) await ciri.writeValueWithoutResponse(k);
      else await ciri.writeValue(k);
      await new Promise(r => setTimeout(r, 20));
    }
  }

  function hantarRawbt(bait) {
    let s = '';
    for (let i = 0; i < bait.length; i++) s += String.fromCharCode(bait[i]);
    const b64 = btoa(s);
    location.href = 'intent:base64,' + b64 + '#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;';
  }

  /* ---------- ESC/POS ---------- */
  function ascii(t) {
    return String(t == null ? '' : t)
      .replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/×/g, 'x').replace(/·/g, '-')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '');
  }
  function balut(t, n) {
    const out = []; let kini = '';
    ascii(t).split(/\s+/).forEach(k => {
      while (k.length > n) { if (kini) { out.push(kini); kini = ''; } out.push(k.slice(0, n)); k = k.slice(n); }
      const c = kini ? kini + ' ' + k : k;
      if (c.length <= n) kini = c; else { out.push(kini); kini = k; }
    });
    if (kini) out.push(kini);
    return out;
  }
  function kiriKanan(a, b, n) {
    a = ascii(a); b = ascii(b);
    const ruang = n - b.length - 1;
    if (a.length > ruang) a = a.slice(0, Math.max(0, ruang));
    return a + ' '.repeat(Math.max(1, n - a.length - b.length)) + b;
  }

  function Pembina(lebar) {
    const n = lebar >= 80 ? 48 : 32;
    const b = [];
    const raw = (...x) => x.forEach(v => b.push(v));
    const teks = t => { for (const ch of ascii(t)) b.push(ch.charCodeAt(0)); };
    const o = {
      n,
      mula() { raw(0x1b, 0x40); return o; },
      tengah() { raw(0x1b, 0x61, 1); return o; },
      kiri() { raw(0x1b, 0x61, 0); return o; },
      tebal(on) { raw(0x1b, 0x45, on ? 1 : 0); return o; },
      besar(on) { raw(0x1d, 0x21, on ? 0x11 : 0); return o; },
      baris(t) { teks(t || ''); raw(0x0a); return o; },
      balut(t, lebarBaris) { balut(t, lebarBaris || n).forEach(x => o.baris(x)); return o; },
      dua(a, c) { return o.baris(kiriKanan(a, c, n)); },
      garis(c) { return o.baris((c || '-').repeat(n)); },
      suap(x) { raw(0x1b, 0x64, x || 3); return o; },
      potong() { raw(0x1d, 0x56, 0x42, 0x00); return o; },
      bait() { return new Uint8Array(b); }
    };
    return o.mula();
  }

  function wang(v) { return (Number(v) || 0).toFixed(2); }

  function baitResit(j, lebar, alamat) {
    const p = Pembina(lebar);
    p.tengah().tebal(true).besar(true).balut(j.nama_kedai || 'IKS Kundur', Math.floor(p.n / 2)).besar(false).tebal(false);
    p.balut(alamat || '').garis();
    p.kiri().dua('No: ' + j.no, '').dua('Tarikh: ' + tarikhPapar(j.tarikh, true), '').garis();
    (j.item || []).forEach(i => {
      p.balut(i.nama);
      p.dua('  ' + i.qty + ' x ' + wang(i.harga), wang(i.qty * i.harga));
    });
    p.garis();
    p.tebal(true).dua('JUMLAH', 'RM' + wang(j.jumlah)).tebal(false);
    p.dua('Bayaran', j.bayaran === 'QR' ? 'DuitNow QR' : 'Tunai');
    if (j.bayaran === 'Tunai') { p.dua('Tunai', 'RM' + wang(j.tunai)); p.dua('Baki', 'RM' + wang(j.baki)); }
    p.garis().tengah().baris('Terima kasih, datang lagi').baris('ikskundurmart.com');
    return p.suap(4).potong().bait();
  }

  function baitLaporan(j, lebar, tajuk) {
    const p = Pembina(lebar);
    p.tengah().tebal(true).baris(tajuk).tebal(false).baris(j.dari === j.hingga ? tarikhPapar(j.dari) : tarikhPapar(j.dari) + ' - ' + tarikhPapar(j.hingga)).garis();
    p.kiri().tebal(true).dua('JUMLAH KESELURUHAN', 'RM' + wang(j.jumlah_besar)).tebal(false);
    p.dua('Online (' + j.online.bil + ')', 'RM' + wang(j.online.jumlah));
    p.dua('Kaunter (' + j.kaunter.bil + ')', 'RM' + wang(j.kaunter.jumlah));
    p.dua('  Tunai', 'RM' + wang(j.kaunter.tunai));
    p.dua('  DuitNow QR', 'RM' + wang(j.kaunter.qr));
    if (j.tempoh !== 'hari' && (j.harian || []).length) {
      p.garis().tebal(true).baris('Ikut hari').tebal(false);
      j.harian.forEach(h => p.dua(tarikhPapar(h.tarikh), 'RM' + wang(h.jumlah)));
    }
    if ((j.item || []).length) {
      p.garis().tebal(true).baris('Ikut produk').tebal(false);
      j.item.forEach(i => { p.balut(i.nama); p.dua('  ' + (i.online + i.kaunter) + ' unit', 'RM' + wang(i.jumlah)); });
    }
    p.garis().tengah().baris('Dicetak ' + tarikhPapar(hariIniMY()));
    return p.suap(4).potong().bait();
  }

  /** Cetak ikut kaedah dalam tetapan. cetakPelayar: fungsi fallback untuk kaedah 'cetak'. */
  async function cetak(bait, cetakPelayar) {
    const t = tetapan();
    if (t.kaedah === 'bluetooth') return hantarBluetooth(bait);
    if (t.kaedah === 'rawbt') return hantarRawbt(bait);
    return cetakPelayar();
  }

  return { tetapan, simpanTetapan, adaBluetooth, bersambung, namaPeranti, sambung, sambungSemula, baitResit, baitLaporan, cetak };
})();
