/* ============ IKS Kundur Mart – admin.js ============ */

const A = { pin: '', tab: 'pesanan', tapis: 'Menunggu Semakan', pesanan: [], produk: [], tetapan: {} };
const TAB_ADMIN = [['pesanan', 'Pesanan'], ['produk', 'Produk'], ['pos', 'Kos pos'], ['kedai', 'Kedai'], ['laporan', 'Laporan']];
const KELAS_STATUS = { 'Menunggu Semakan': 'semak', 'Dibayar': 'bayar', 'Dihantar': 'hantar', 'Batal': 'batal' };

document.addEventListener('DOMContentLoaded', () => {
  const app = document.getElementById('app');
  skrinPin(app, 'Admin IKS Kundur', 'iks_admin_pin', 'aLogin', pin => {
    A.pin = pin;
    const k = document.getElementById('keluar');
    k.hidden = false;
    k.onclick = () => { simpan('iks_admin_pin', null); location.reload(); };
    rangka();
  });
});

function rangka() {
  document.getElementById('app').innerHTML =
    '<nav class="tab" role="tablist">' + TAB_ADMIN.map(t => '<button type="button" role="tab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</nav>' +
    '<section id="isi" style="padding-bottom:3rem"></section>';
  document.querySelector('.tab').onclick = e => { const b = e.target.closest('[data-t]'); if (b) pilihTab(b.dataset.t); };
  pilihTab(location.hash.slice(1) || 'pesanan');
}

function pilihTab(t) {
  if (!TAB_ADMIN.some(x => x[0] === t)) t = 'pesanan';
  A.tab = t; history.replaceState(null, '', '#' + t);
  document.querySelectorAll('.tab [data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t)));
  const isi = document.getElementById('isi');
  isi.innerHTML = '<p class="kosong"><span class="pusing"></span> Memuatkan…</p>';
  ({ pesanan: tabPesanan, produk: tabProduk, pos: tabPos, kedai: tabKedai, laporan: () => lukisLaporan(isi, 'aLaporan', A.pin) })[t]();
}

async function panggil(aksi, data) { return api(aksi, Object.assign({ pin: A.pin }, data || {})); }
function isi() { return document.getElementById('isi'); }

/* =========================== PESANAN =========================== */
async function tabPesanan() {
  try { const j = await panggil('aPesanan', { status: A.tapis === 'Semua' ? '' : A.tapis }); A.pesanan = j.pesanan; }
  catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  lukisPesanan();
}

function lukisPesanan() {
  const pilihan = ['Menunggu Semakan', 'Dibayar', 'Dihantar', 'Batal', 'Semua'];
  isi().innerHTML =
    '<div class="chip-deret" id="tapis">' + pilihan.map(s => '<button class="chip" type="button" aria-pressed="' + (s === A.tapis) + '" data-s="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' +
    (A.pesanan.length ? A.pesanan.map(kadPesanan).join('') : '<p class="kosong">Tiada pesanan dengan status ini.</p>');
  document.getElementById('tapis').onclick = e => {
    const b = e.target.closest('[data-s]'); if (!b) return;
    A.tapis = b.dataset.s; isi().innerHTML = '<p class="kosong"><span class="pusing"></span></p>'; tabPesanan();
  };
  isi().querySelectorAll('[data-aksi]').forEach(b => { b.onclick = () => aksiPesanan(b.dataset.aksi, b.dataset.no); });
}

function kadPesanan(o) {
  const b = esc(o.no);
  return '<article class="kotak">' +
    '<div class="deret antara"><b>' + b + '</b><span class="pil ' + (KELAS_STATUS[o.status] || '') + '">' + esc(o.status) + '</span></div>' +
    '<p class="kecil" style="margin:.2rem 0 .6rem">' + esc(tarikhPapar(o.tarikh, true)) + (o.tarikh_bayar ? ' · dibayar ' + esc(tarikhPapar(o.tarikh_bayar, true)) : '') + '</p>' +
    '<p style="margin:0 0 .4rem"><b>' + esc(o.nama) + '</b> · <a href="' + esc(waLink(o.telefon, 'Salam ' + o.nama + ', ini ' + IKS.NAMA + ' berkenaan pesanan ' + o.no + '.')) + '" target="_blank" rel="noopener">' + esc(o.telefon) + '</a><br>' +
      '<span class="kecil">' + esc(o.alamat) + ', ' + esc(o.poskod) + ' ' + esc(o.negeri) + '</span></p>' +
    '<table><tbody>' + o.item.map(i => '<tr><td>' + esc(i.nama) + ' × ' + i.qty + '</td><td class="n">' + rm(i.harga * i.qty) + '</td></tr>').join('') +
      '<tr><td class="kecil">Pos (' + esc(berat(o.berat_g)) + ', ' + esc(o.zon) + ')</td><td class="n">' + rm(o.kos_pos) + '</td></tr>' +
      '<tr><td><b>Jumlah</b></td><td class="n"><b>' + rm(o.jumlah) + '</b></td></tr></tbody></table>' +
    (o.catatan ? '<p class="kecil">Catatan: ' + esc(o.catatan) + '</p>' : '') +
    (o.tracking ? '<p class="kecil">Tracking: <b>' + esc(o.tracking) + '</b></p>' : '') +
    '<div class="deret" style="margin-top:.7rem">' +
      (o.ada_bukti ? '<button class="btn kedua kecil" type="button" data-aksi="bukti" data-no="' + b + '">Lihat bukti</button>' : '') +
      (o.status === 'Menunggu Semakan' ? '<button class="btn kecil" type="button" data-aksi="bayar" data-no="' + b + '">Tanda Dibayar</button>' : '') +
      (o.status === 'Menunggu Semakan' || o.status === 'Dibayar' ? '<button class="btn emas kecil" type="button" data-aksi="hantar" data-no="' + b + '">Tanda Dihantar</button>' : '') +
      (o.status === 'Dihantar' ? '<button class="btn kedua kecil" type="button" data-aksi="maklum" data-no="' + b + '">WhatsApp tracking</button>' : '') +
      (o.status !== 'Batal' ? '<button class="btn bahaya kecil" type="button" data-aksi="batal" data-no="' + b + '">Batal</button>'
        : '<button class="btn kedua kecil" type="button" data-aksi="semak" data-no="' + b + '">Buka semula</button>') +
    '</div></article>';
}

function mesejTracking(o) {
  return 'Salam ' + o.nama + ', pesanan ' + o.no + ' dari ' + IKS.NAMA + ' telah dipos.\nNo. tracking: ' + o.tracking + '\nTerima kasih kerana membeli!';
}

async function aksiPesanan(aksi, no) {
  const o = A.pesanan.filter(x => x.no === no)[0];
  if (aksi === 'bukti') {
    buka('<div class="dlg-kepala"><h2>Bukti ' + esc(no) + '</h2><button class="x" type="button" onclick="tutup()">×</button></div><p class="kosong"><span class="pusing"></span></p>', 'lebar');
    try {
      const j = await panggil('aBukti', { no: no });
      document.getElementById('dlgIsi').innerHTML = '<div class="dlg-kepala"><h2>Bukti ' + esc(no) + '</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
        '<p>Jumlah sepatutnya: <b>' + rm(o.jumlah) + '</b></p><img src="' + j.data + '" alt="Bukti bayaran" style="border-radius:12px;margin:0 auto">' +
        '<p class="kecil" style="margin-top:.6rem"><a href="' + esc(j.pautan) + '" target="_blank" rel="noopener">Buka dalam Google Drive</a></p>';
    } catch (e) { document.getElementById('dlgIsi').insertAdjacentHTML('beforeend', ralatHtml(e.message)); }
    return;
  }
  if (aksi === 'maklum') { window.open(waLink(o.telefon, mesejTracking(o)), '_blank', 'noopener'); return; }
  let status, tracking = '';
  if (aksi === 'bayar') status = 'Dibayar';
  if (aksi === 'semak') status = 'Menunggu Semakan';
  if (aksi === 'batal') { if (!confirm('Batalkan pesanan ' + no + '?' + (o.status !== 'Menunggu Semakan' ? ' Stok akan dipulangkan.' : ''))) return; status = 'Batal'; }
  if (aksi === 'hantar') {
    tracking = prompt('No. tracking untuk ' + no + ':', o.tracking || '');
    if (tracking === null) return;
    status = 'Dihantar';
  }
  try {
    const j = await panggil('aStatus', { no: no, status: status, tracking: tracking, tapis: A.tapis === 'Semua' ? '' : A.tapis });
    A.pesanan = j.pesanan; lukisPesanan(); toast(no + ': ' + status);
    if (status === 'Dihantar' && tracking && confirm('Maklumkan pelanggan di WhatsApp sekarang?')) {
      window.open(waLink(o.telefon, mesejTracking(Object.assign({}, o, { tracking: tracking }))), '_blank', 'noopener');
    }
  } catch (e) { toast(e.message); }
}

/* =========================== PRODUK =========================== */
async function tabProduk() {
  try { A.produk = (await panggil('aProduk')).produk; } catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  lukisProduk();
}

function lukisProduk() {
  isi().innerHTML =
    '<div class="deret antara" style="margin-bottom:1rem"><h2 style="margin:0">Produk (' + A.produk.length + ')</h2>' +
    '<button class="btn" type="button" id="tambahProduk">+ Tambah produk</button></div>' +
    (A.produk.length ? A.produk.map(p =>
      '<div class="kotak baris-produk">' + gambarProduk(p, 'mini') +
        '<div><b>' + esc(p.nama) + '</b> ' + (p.aktif ? '' : '<span class="pil mati">Tidak aktif</span>') +
        '<div class="kecil">' + rm(p.harga) + ' · ' + esc(berat(p.berat_g)) + ' · stok ' + (p.stok === '' ? '∞' : esc(p.stok)) + (p.kategori ? ' · ' + esc(p.kategori) : '') + '</div></div>' +
        '<button class="btn kedua kecil" type="button" data-id="' + esc(p.id) + '">Ubah</button>' +
      '</div>').join('') : '<p class="kosong">Belum ada produk. Kedai sedang memaparkan produk contoh.</p>');
  document.getElementById('tambahProduk').onclick = () => borangProduk({ aktif: true, stok: '' });
  isi().querySelectorAll('[data-id]').forEach(b => { b.onclick = () => borangProduk(A.produk.filter(p => p.id === b.dataset.id)[0]); });
}

function borangProduk(p) {
  const kat = [...new Set(A.produk.map(x => x.kategori).filter(Boolean))];
  buka(
    '<div class="dlg-kepala"><h2>' + (p.id ? 'Ubah produk' : 'Produk baharu') + '</h2><button class="x" type="button" onclick="tutup()">×</button></div>' +
    '<form class="borang" id="fProduk">' +
      '<label>Nama produk<input name="nama" required value="' + esc(p.nama) + '"></label>' +
      '<div class="dua"><label>Harga (RM)<input name="harga" type="number" step="0.01" min="0" inputmode="decimal" required value="' + esc(p.harga) + '"></label>' +
      '<label>Berat (gram)<input name="berat_g" type="number" step="1" min="0" inputmode="numeric" required value="' + esc(p.berat_g) + '"></label></div>' +
      '<div class="dua"><label>Stok <input name="stok" type="number" step="1" min="0" inputmode="numeric" placeholder="kosong = tiada had" value="' + esc(p.stok) + '"></label>' +
      '<label>Kategori<input name="kategori" list="senaraiKat" value="' + esc(p.kategori) + '"><datalist id="senaraiKat">' + kat.map(k => '<option value="' + esc(k) + '">').join('') + '</datalist></label></div>' +
      '<label>Keterangan<textarea name="keterangan">' + esc(p.keterangan) + '</textarea></label>' +
      '<label>Susunan (nombor kecil dipapar dahulu)<input name="susunan" type="number" step="1" value="' + esc(p.susunan === 999 ? '' : p.susunan) + '"></label>' +
      '<div><b>Gambar</b><div class="deret" style="margin-top:.4rem"><span id="pratontonGambar">' + gambarProduk(p.nama ? p : { nama: '?', gambar: p.gambar }, 'pratonton') + '</span>' +
        '<label class="btn kedua kecil">Muat naik gambar<input type="file" accept="image/*" id="failGambar" hidden></label></div>' +
        '<label style="margin-top:.5rem">atau tampal URL gambar<input name="gambar" type="url" value="' + esc(p.gambar) + '" placeholder="https://"></label></div>' +
      '<label class="cek"><input type="checkbox" name="aktif"' + (p.aktif !== false ? ' checked' : '') + '> Aktif (dipapar di kedai &amp; POS)</label>' +
      '<div id="ralatProduk"></div>' +
      '<div class="deret antara">' + (p.id ? '<button class="btn bahaya" type="button" id="padamProduk">Padam</button>' : '<span></span>') +
        '<button class="btn" type="submit">Simpan</button></div>' +
    '</form>', 'lebar');
  const f = document.getElementById('fProduk');
  const r = document.getElementById('ralatProduk');
  const pratonton = () => { document.getElementById('pratontonGambar').innerHTML = gambarProduk({ nama: f.nama.value || '?', gambar: f.gambar.value }, 'pratonton'); };
  f.gambar.oninput = pratonton;
  document.getElementById('failGambar').onchange = async e => {
    const fail = e.target.files[0]; if (!fail) return;
    r.innerHTML = '<div class="mesej ok"><span class="pusing"></span> Memuat naik gambar…</div>';
    try {
      const data = await kecilkanGambar(fail, 1000, 0.85);
      const j = await panggil('aGambar', { data: data, nama: f.nama.value || 'produk' });
      f.gambar.value = j.url; pratonton(); r.innerHTML = '<div class="mesej ok">Gambar dimuat naik. Tekan Simpan.</div>';
    } catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    d.aktif = f.aktif.checked; d.id = p.id || '';
    const b = f.querySelector('[type=submit]'); b.disabled = true;
    try { A.produk = (await panggil('aProdukSimpan', { produk: d })).produk; tutup(); lukisProduk(); toast('Produk disimpan'); }
    catch (x) { r.innerHTML = ralatHtml(x.message); b.disabled = false; }
  };
  const pd = document.getElementById('padamProduk');
  if (pd) pd.onclick = async () => {
    if (!confirm('Padam ' + p.nama + '? (Untuk sorok sementara, nyahtanda "Aktif" sahaja.)')) return;
    try { A.produk = (await panggil('aProdukPadam', { id: p.id })).produk; tutup(); lukisProduk(); toast('Produk dipadam'); }
    catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
}

/* =========================== TETAPAN =========================== */
async function muatTetapan() { A.tetapan = (await panggil('aTetapan')).tetapan; }

async function tabPos() {
  try { await muatTetapan(); } catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  const t = A.tetapan;
  const medan = (n, l) => '<label>' + l + '<input name="' + n + '" type="number" step="0.01" min="0" inputmode="decimal" value="' + esc(t[n]) + '"></label>';
  isi().innerHTML =
    '<h2>Kos pos</h2>' +
    '<form class="borang kotak" id="fPos">' +
      '<h3>Semenanjung</h3><div class="dua">' + medan('sm_pertama', 'Kg pertama (RM)') + medan('sm_tambahan', 'Setiap kg tambahan (RM)') + '</div>' +
      '<h3>Sabah / Sarawak / Labuan</h3><div class="dua">' + medan('ss_pertama', 'Kg pertama (RM)') + medan('ss_tambahan', 'Setiap kg tambahan (RM)') + '</div>' +
      medan('pos_percuma', 'Pos percuma jika belian (barang) RM … ke atas (0 = tiada)') +
      '<div id="contohPos" class="mesej ok"></div><div id="ralatPos"></div>' +
      '<button class="btn" type="submit">Simpan kos pos</button>' +
    '</form>' +
    '<p class="kecil">Berat dibundarkan ke atas ke kg penuh (cth 1.2 kg = 2 kg). Berat ikut jumlah berat produk dalam troli.</p>';
  const f = document.getElementById('fPos');
  const contoh = () => {
    const x = Object.fromEntries(new FormData(f));
    document.getElementById('contohPos').innerHTML = 'Contoh 2.5 kg (dikira 3 kg), belian RM50: Semenanjung <b>' + rm(kiraPos(2500, 50, 'Selangor', x)) +
      '</b> · Sabah/Sarawak <b>' + rm(kiraPos(2500, 50, 'Sabah', x)) + '</b>';
  };
  f.oninput = contoh; contoh();
  f.onsubmit = e => simpanTetapan(e, f, 'ralatPos');
}

async function tabKedai() {
  try { await muatTetapan(); } catch (e) { isi().innerHTML = ralatHtml(e.message); return; }
  const t = A.tetapan;
  isi().innerHTML =
    '<h2>Tetapan kedai</h2>' +
    '<form class="borang kotak" id="fKedai">' +
      '<label>Nama kedai<input name="nama_kedai" value="' + esc(t.nama_kedai) + '"></label>' +
      '<label>No. WhatsApp kedai (pesanan dihantar ke sini)<input name="whatsapp" type="tel" inputmode="tel" placeholder="cth: 60123456789" value="' + esc(t.whatsapp) + '"></label>' +
      '<div><b>Gambar DuitNow QR</b><p class="kecil" style="margin:.2rem 0 .5rem">Dipapar kepada pelanggan semasa bayar.</p>' +
        '<div class="deret"><span id="pratontonQr">' + (t.qr_url ? '<img class="pratonton" style="object-fit:contain;background:#fff" src="' + esc(t.qr_url) + '" alt="QR">' : '<span class="kecil">Belum ada</span>') + '</span>' +
        '<label class="btn kedua kecil">Muat naik QR<input type="file" accept="image/*" id="failQr" hidden></label></div>' +
        '<label style="margin-top:.5rem">atau URL gambar QR<input name="qr_url" type="url" value="' + esc(t.qr_url) + '"></label></div>' +
      '<div id="ralatKedai"></div>' +
      '<button class="btn" type="submit">Simpan tetapan</button>' +
    '</form>' +
    '<p class="kecil">Alamat dan waktu operasi dalam laman diubah dalam fail config.js.</p>';
  const f = document.getElementById('fKedai');
  document.getElementById('failQr').onchange = async e => {
    const fail = e.target.files[0]; if (!fail) return;
    const r = document.getElementById('ralatKedai');
    r.innerHTML = '<div class="mesej ok"><span class="pusing"></span> Memuat naik QR…</div>';
    try {
      const data = await kecilkanGambar(fail, 1200, 0.92);
      const j = await panggil('aGambar', { data: data, nama: 'duitnow-qr' });
      f.qr_url.value = j.url;
      document.getElementById('pratontonQr').innerHTML = '<img class="pratonton" style="object-fit:contain;background:#fff" src="' + esc(j.url) + '" alt="QR">';
      r.innerHTML = '<div class="mesej ok">QR dimuat naik. Tekan Simpan tetapan.</div>';
    } catch (x) { r.innerHTML = ralatHtml(x.message); }
  };
  f.onsubmit = e => simpanTetapan(e, f, 'ralatKedai');
}

async function simpanTetapan(e, f, idRalat) {
  e.preventDefault();
  const b = f.querySelector('[type=submit]'); b.disabled = true;
  try {
    A.tetapan = (await panggil('aTetapanSimpan', { tetapan: Object.fromEntries(new FormData(f)) })).tetapan;
    document.getElementById(idRalat).innerHTML = '<div class="mesej ok">Disimpan.</div>'; toast('Tetapan disimpan');
  } catch (x) { document.getElementById(idRalat).innerHTML = ralatHtml(x.message); }
  b.disabled = false;
}
