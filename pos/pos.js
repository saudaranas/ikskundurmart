/* ============ IKS Kundur Mart – pos.js (jualan kaunter) ============ */

const P = { pin: '', produk: [], namaKedai: IKS.NAMA, troli: {}, bayaran: 'Tunai', cari: '', menyimpan: false, laporan: false };

document.addEventListener('DOMContentLoaded', () => {
  skrinPin(document.getElementById('app'), 'Kaunter IKS Kundur', 'iks_pos_pin', 'kLogin', (pin, j) => {
    P.pin = pin; P.produk = j.produk || []; P.namaKedai = (j.tetapan && j.tetapan.nama_kedai) || IKS.NAMA;
    const k = document.getElementById('keluar'), l = document.getElementById('btnLaporan'), pr = document.getElementById('btnPrinter');
    k.hidden = false; l.hidden = false; pr.hidden = false;
    pr.onclick = dialogPrinter;
    Pencetak.sambungSemula().then(labelPrinter);
    labelPrinter();
    k.onclick = () => { simpan('iks_pos_pin', null); location.reload(); };
    l.onclick = () => { P.laporan = !P.laporan; l.textContent = P.laporan ? 'Jualan' : 'Laporan'; P.laporan ? lukisLaporan(document.getElementById('app'), 'kLaporan', P.pin) : lukis(); };
    lukis();
  });
});

function cariP(id) { return P.produk.filter(p => String(p.id) === String(id))[0]; }

function kira() {
  let jumlah = 0, bil = 0; const item = [];
  Object.keys(P.troli).forEach(id => { const p = cariP(id), q = P.troli[id]; if (p && q) { item.push({ p, q }); jumlah += p.harga * q; bil += q; } });
  return { item, bil, jumlah: Math.round(jumlah * 100) / 100 };
}

function lukis() {
  const app = document.getElementById('app');
  app.innerHTML =
    '<div class="pos-susun">' +
      '<section>' +
        '<input type="search" id="cariProduk" placeholder="Cari produk…" value="' + esc(P.cari) + '" style="margin-bottom:.75rem">' +
        '<div class="pos-grid" id="gridPos"></div>' +
      '</section>' +
      '<aside class="kotak pos-troli" id="troliPos"></aside>' +
    '</div>';
  const c = document.getElementById('cariProduk');
  c.oninput = () => { P.cari = c.value; lukisGrid(); };
  document.getElementById('gridPos').onclick = e => {
    const b = e.target.closest('[data-id]'); if (!b) return;
    P.troli[b.dataset.id] = (P.troli[b.dataset.id] || 0) + 1; lukisGrid(); lukisTroli();
  };
  lukisGrid(); lukisTroli();
}

function lukisGrid() {
  const q = P.cari.trim().toLowerCase();
  const s = P.produk.filter(p => !q || p.nama.toLowerCase().indexOf(q) >= 0 || String(p.kategori).toLowerCase().indexOf(q) >= 0);
  document.getElementById('gridPos').innerHTML = s.length ? s.map(p =>
    '<button type="button" data-id="' + esc(p.id) + '">' + gambarProduk(p) +
      (P.troli[p.id] ? '<span class="bil-pos">' + P.troli[p.id] + '</span>' : '') +
      '<div class="t">' + esc(p.nama) + '<small>' + rm(p.harga) + (p.stok !== '' && p.stok != null ? ' · stok ' + esc(p.stok) : '') + '</small></div>' +
    '</button>').join('') : '<p class="kosong">' + (P.produk.length ? 'Tiada padanan.' : 'Belum ada produk aktif. Tambah produk dalam /admin/.') + '</p>';
}

function lukisTroli() {
  const k = kira();
  const el = document.getElementById('troliPos');
  el.innerHTML =
    '<div class="deret antara"><h3 style="margin:0">Jualan</h3>' + (k.bil ? '<button class="btn bahaya kecil" type="button" id="kosongkan">Kosongkan</button>' : '') + '</div>' +
    (k.bil ? '<ul class="senarai">' + k.item.map(x =>
      '<li style="grid-template-columns:1fr auto auto">' +
        '<div><div class="nm">' + esc(x.p.nama) + '</div><div class="kecil">' + rm(x.p.harga) + '</div></div>' +
        '<div class="qty kecil"><button type="button" data-k="-" data-id="' + esc(x.p.id) + '">−</button><span>' + x.q + '</span><button type="button" data-k="+" data-id="' + esc(x.p.id) + '">+</button></div>' +
        '<b>' + rm(x.p.harga * x.q) + '</b></li>').join('') + '</ul>'
      : '<p class="kosong">Ketik produk untuk tambah.</p>') +
    '<div class="ringkas"><div class="jum"><span>Jumlah</span><span>' + rm(k.jumlah) + '</span></div></div>' +
    '<div class="pilih-bayar">' + ['Tunai', 'QR'].map(b => '<button type="button" data-b="' + b + '" aria-pressed="' + (P.bayaran === b) + '">' + (b === 'QR' ? 'DuitNow QR' : 'Tunai') + '</button>').join('') + '</div>' +
    (P.bayaran === 'Tunai' ? '<label class="borang" style="margin-bottom:.5rem"><span>Tunai diterima (RM)</span><input id="tunai" type="number" step="0.01" min="0" inputmode="decimal" placeholder="' + k.jumlah.toFixed(2) + '"></label>' +
      '<p id="baki" class="kecil"></p>' : '') +
    '<div id="ralatPos"></div>' +
    '<button class="btn penuh" type="button" id="selesai"' + (k.bil ? '' : ' disabled') + '>Selesai · ' + rm(k.jumlah) + '</button>';
  el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const id = b.dataset.id, q = P.troli[id] || 0;
    if (b.dataset.k === '+') P.troli[id] = q + 1; else if (q <= 1) delete P.troli[id]; else P.troli[id] = q - 1;
    lukisGrid(); lukisTroli();
  });
  el.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { P.bayaran = b.dataset.b; lukisTroli(); });
  const ks = document.getElementById('kosongkan');
  if (ks) ks.onclick = () => { if (confirm('Kosongkan jualan ini?')) { P.troli = {}; lukisGrid(); lukisTroli(); } };
  const t = document.getElementById('tunai');
  if (t) t.oninput = () => {
    const v = Number(t.value) || 0;
    document.getElementById('baki').innerHTML = v ? (v >= k.jumlah ? 'Baki: <b>' + rm(v - k.jumlah) + '</b>' : '<span style="color:var(--merah)">Tunai tidak cukup</span>') : '';
  };
  document.getElementById('selesai').onclick = selesai;
}

async function selesai() {
  if (P.menyimpan) return;
  const k = kira(); if (!k.bil) return;
  const t = document.getElementById('tunai');
  const tunai = t && t.value ? Number(t.value) : k.jumlah;
  const r = document.getElementById('ralatPos');
  if (P.bayaran === 'Tunai' && tunai < k.jumlah) { r.innerHTML = ralatHtml('Tunai diterima kurang daripada jumlah.'); return; }
  const b = document.getElementById('selesai');
  P.menyimpan = true; b.disabled = true; b.innerHTML = '<span class="pusing"></span> Menyimpan…';
  try {
    const j = await api('kJual', { pin: P.pin, bayaran: P.bayaran, tunai: P.bayaran === 'Tunai' ? tunai : '', item: k.item.map(x => ({ id: x.p.id, qty: x.q })) });
    // kemas kini stok tempatan
    j.item.forEach(i => { const p = cariP(i.id); if (p && p.stok !== '' && p.stok != null) p.stok = Math.max(0, Number(p.stok) - i.qty); });
    P.troli = {}; lukisGrid(); lukisTroli();
    tunjukResit(j);
    if (Pencetak.tetapan().auto) cetakResit(j, true);
  } catch (e) {
    r.innerHTML = ralatHtml(e.message); b.disabled = false; b.textContent = 'Selesai · ' + rm(k.jumlah);
  } finally { P.menyimpan = false; }
}

function htmlResit(j) {
  return '<div class="resit">' +
    '<h3>' + esc(j.nama_kedai || P.namaKedai) + '</h3>' +
    '<div class="t">' + esc(IKS.ALAMAT) + '</div><hr>' +
    '<div>No: ' + esc(j.no) + '<br>Tarikh: ' + esc(tarikhPapar(j.tarikh, true)) + '</div><hr>' +
    '<table><tbody>' + j.item.map(i => '<tr><td>' + esc(i.nama) + '<br>' + i.qty + ' × ' + Number(i.harga).toFixed(2) + '</td><td class="n">' + (i.qty * i.harga).toFixed(2) + '</td></tr>').join('') + '</tbody></table><hr>' +
    '<table><tbody><tr><td><b>JUMLAH</b></td><td class="n"><b>' + rm(j.jumlah) + '</b></td></tr>' +
    '<tr><td>Bayaran</td><td class="n">' + (j.bayaran === 'QR' ? 'DuitNow QR' : 'Tunai') + '</td></tr>' +
    (j.bayaran === 'Tunai' ? '<tr><td>Tunai</td><td class="n">' + rm(j.tunai) + '</td></tr><tr><td>Baki</td><td class="n">' + rm(j.baki) + '</td></tr>' : '') +
    '</tbody></table><hr><div class="t">Terima kasih, datang lagi!</div></div>';
}

function tunjukResit(j) {
  buka(
    '<div class="dlg-kepala"><h2>Jualan disimpan</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
    (j.bayaran === 'Tunai' ? '<div class="mesej ok" style="font-size:1.2rem">Baki kepada pelanggan: <b>' + rm(j.baki) + '</b></div>' : '') +
    htmlResit(j) +
    '<div id="ralatCetak"></div>' +
    '<div class="deret antara" style="margin-top:1rem"><button class="btn kedua" type="button" onclick="tutup()">Jualan baru</button>' +
    '<button class="btn" type="button" id="cetakResit">Cetak resit</button></div>'
  );
  document.getElementById('cetakResit').onclick = () => cetakResit(j, false);
}

function cetakPelayarResit(j) {
  const c = document.getElementById('cetak');
  document.body.classList.toggle('kertas-80', Pencetak.tetapan().lebar >= 80);
  c.innerHTML = htmlResit(j);
  setTimeout(() => { window.print(); setTimeout(() => { c.innerHTML = ''; }, 500); }, 50);
}

async function cetakResit(j, auto) {
  const t = Pencetak.tetapan();
  if (t.kaedah === 'cetak') { tutup(); return cetakPelayarResit(j); }
  const b = document.getElementById('cetakResit'), r = document.getElementById('ralatCetak');
  if (b) { b.disabled = true; b.innerHTML = '<span class="pusing"></span> Mencetak…'; }
  try {
    await Pencetak.cetak(Pencetak.baitResit(j, t.lebar, IKS.ALAMAT), () => cetakPelayarResit(j));
    if (b) b.textContent = 'Cetak lagi';
  } catch (e) {
    if (r) r.innerHTML = ralatHtml(e.message);
    if (b) b.textContent = 'Cetak resit';
  } finally { if (b) b.disabled = false; labelPrinter(); }
}

function labelPrinter() {
  const pr = document.getElementById('btnPrinter'); if (!pr) return;
  const t = Pencetak.tetapan();
  pr.textContent = t.kaedah === 'bluetooth' ? (Pencetak.bersambung() ? 'Printer: sambung' : 'Printer: belum sambung') : 'Printer';
}

function dialogPrinter() {
  const t = Pencetak.tetapan();
  const pilihan = [
    ['bluetooth', 'Bluetooth (terus dari Chrome)', 'Untuk printer thermal Bluetooth. Guna Chrome di Android atau komputer.'],
    ['rawbt', 'App RawBT (Android)', 'Jika printer tak muncul dalam senarai Bluetooth. Pasang app RawBT dari Play Store dan pasangkan printer di situ.'],
    ['cetak', 'Dialog cetak biasa', 'Printer USB atau Wi-Fi di komputer.']
  ];
  buka(
    '<div class="dlg-kepala"><h2>Printer resit</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
    '<div class="borang">' +
      '<fieldset class="pilih-kaedah"><legend>Cara cetak</legend>' + pilihan.map(p =>
        '<label class="kaedah"><input type="radio" name="kaedah" value="' + p[0] + '"' + (t.kaedah === p[0] ? ' checked' : '') + '>' +
        '<span><b>' + p[1] + '</b><small>' + p[2] + '</small></span></label>').join('') + '</fieldset>' +
      '<fieldset class="pilih-kaedah"><legend>Lebar kertas</legend><div class="deret">' + [58, 80].map(w =>
        '<label class="kaedah sebaris"><input type="radio" name="lebar" value="' + w + '"' + (Number(t.lebar) === w ? ' checked' : '') + '><span><b>' + w + ' mm</b></span></label>').join('') + '</div></fieldset>' +
      '<label class="kaedah sebaris"><input type="checkbox" id="autoCetak"' + (t.auto ? ' checked' : '') + '><span><b>Cetak resit terus selepas setiap jualan</b></span></label>' +
      '<div id="statusBt"></div><div id="ralatPrinter"></div>' +
      '<div class="deret antara" style="margin-top:1rem">' +
        '<button class="btn kedua" type="button" id="ujiPrinter">Cetak ujian</button>' +
        '<button class="btn" type="button" id="sambungBt">Sambung printer</button>' +
      '</div>' +
    '</div>'
  );
  const dlg = document.getElementById('dlgIsi');
  const kemas = () => {
    const k = dlg.querySelector('[name=kaedah]:checked').value;
    Pencetak.simpanTetapan({ kaedah: k, lebar: Number(dlg.querySelector('[name=lebar]:checked').value), auto: document.getElementById('autoCetak').checked });
    document.getElementById('sambungBt').hidden = k !== 'bluetooth';
    document.getElementById('statusBt').innerHTML = k === 'bluetooth'
      ? (Pencetak.adaBluetooth()
        ? '<p class="kecil">' + (Pencetak.bersambung() ? 'Bersambung: <b>' + esc(Pencetak.namaPeranti()) + '</b>' : 'Belum bersambung. Hidupkan printer, kemudian tekan Sambung printer.') + '</p>'
        : '<div class="mesej ralat">Pelayar ini tak sokong Bluetooth. Buka halaman ini dalam Chrome, atau pilih App RawBT.</div>')
      : '';
    labelPrinter();
  };
  dlg.querySelectorAll('input').forEach(i => i.onchange = kemas);
  kemas();
  document.getElementById('sambungBt').onclick = async () => {
    const r = document.getElementById('ralatPrinter'); r.innerHTML = '';
    try { await Pencetak.sambung(); kemas(); }
    catch (e) { if (e.name !== 'NotFoundError') r.innerHTML = ralatHtml(e.message); }
  };
  document.getElementById('ujiPrinter').onclick = async () => {
    const r = document.getElementById('ralatPrinter'); r.innerHTML = '';
    const uji = { no: 'UJIAN', tarikh: new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'short', timeStyle: 'short' }).format(new Date()), nama_kedai: P.namaKedai,
      item: [{ nama: 'Cetakan ujian', qty: 1, harga: 0 }], jumlah: 0, bayaran: 'Tunai', tunai: 0, baki: 0 };
    try {
      const t2 = Pencetak.tetapan();
      if (t2.kaedah === 'cetak') { tutup(); return cetakPelayarResit(uji); }
      await Pencetak.cetak(Pencetak.baitResit(uji, t2.lebar, IKS.ALAMAT), () => cetakPelayarResit(uji));
    } catch (e) { r.innerHTML = ralatHtml(e.message); }
    kemas();
  };
}
