/* ============ IKS Kundur Mart – app.js (kedai) ============ */

const PRODUK_CONTOH = [
  { id: 'c1', nama: 'Dodol', kategori: 'Dodol & Wajik', harga: 15, berat_g: 500, stok: '', keterangan: '' },
  { id: 'c2', nama: 'Wajik', kategori: 'Dodol & Wajik', harga: 13, berat_g: 400, stok: '', keterangan: '' },
  { id: 'c3', nama: 'Kuih Baulu', kategori: 'Kuih', harga: 12, berat_g: 300, stok: '', keterangan: '' },
  { id: 'c4', nama: 'Kuih Sirat', kategori: 'Kuih', harga: 10, berat_g: 250, stok: '', keterangan: '' },
  { id: 'c5', nama: 'Kuih Denderam', kategori: 'Kuih', harga: 12, berat_g: 300, stok: '', keterangan: '' },
  { id: 'c6', nama: 'Kuih Goyang', kategori: 'Kuih', harga: 9, berat_g: 200, stok: '', keterangan: '' },
  { id: 'c7', nama: 'Kuih Bakar', kategori: 'Kuih', harga: 14, berat_g: 450, stok: '', keterangan: '' },
  { id: 'c8', nama: 'Crispy Pegaga', kategori: 'Kerepek & Crispy', harga: 10, berat_g: 150, stok: '', keterangan: '' },
  { id: 'c9', nama: 'Crispy Peria', kategori: 'Kerepek & Crispy', harga: 10, berat_g: 150, stok: '', keterangan: '' },
  { id: 'c10', nama: 'Kerepek', kategori: 'Kerepek & Crispy', harga: 8, berat_g: 250, stok: '', keterangan: '' }
].map(p => Object.assign(p, { aktif: true, gambar: '' }));

const TETAPAN_CONTOH = { nama_kedai: IKS.NAMA, whatsapp: '', qr_url: '', sm_pertama: 8, sm_tambahan: 3, ss_pertama: 15, ss_tambahan: 6, pos_percuma: 0 };

const S = {
  produk: [], tetapan: TETAPAN_CONTOH, contoh: true, kategori: 'Semua',
  troli: {}, pelanggan: {}, bukti: '', menghantar: false
};

/* ---------------- Mula ---------------- */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-alamat]').forEach(el => { el.textContent = IKS.ALAMAT; });
  document.querySelectorAll('[data-waktu]').forEach(el => { el.innerHTML = IKS.WAKTU.map(esc).join('<br>'); });
  document.querySelectorAll('[data-maps]').forEach(el => { el.href = IKS.MAPS; });
  document.getElementById('tahun').textContent = new Date().getFullYear();
  document.getElementById('btnTroli').onclick = bukaTroli;
  document.getElementById('barBtn').onclick = bukaTroli;
  pasangMenu();
  try { S.troli = JSON.parse(ambil('iks_troli', true) || '{}') || {}; } catch (e) { S.troli = {}; }
  try { S.pelanggan = JSON.parse(ambil('iks_pelanggan', true) || '{}') || {}; } catch (e) { S.pelanggan = {}; }
  pasangSlider(slaidSimpanan() || SLIDER_LALAI);
  document.getElementById('slider').addEventListener('click', e => {
    const a = e.target.closest('a[href^="#p="]');
    if (a) { e.preventDefault(); bukaProduk(decodeURIComponent(a.getAttribute('href').slice(3))); }
  });
  muat();
});

async function muat() {
  let ralat = '';
  if (adaApi()) {
    try {
      const j = await api('produk');
      S.tetapan = Object.assign({}, TETAPAN_CONTOH, j.tetapan || {});
      if (j.produk && j.produk.length) { S.produk = j.produk; S.contoh = false; }
      // Backend lama tiada "slider" → kekal slaid lalai
      if (Array.isArray(j.slider)) {
        const baru = j.slider.length ? j.slider : null;
        simpan('iks_slider', baru ? JSON.stringify(baru) : null, true);
        const sasaran = baru || SLIDER_LALAI;
        if (JSON.stringify(sasaran) !== JSON.stringify(S.slider)) pasangSlider(sasaran);
      }
      lukisArtikelUtama(j.artikel);
    } catch (e) { ralat = e.message; }
  }
  // Produk contoh hanya untuk mod pembangunan (GAS_URL kosong). Kedai sebenar tidak paparkan harga rekaan.
  if (S.contoh && !adaApi()) S.produk = PRODUK_CONTOH;
  else if (S.contoh) S.contoh = false;
  if (S.tetapan.nama_kedai) document.querySelectorAll('[data-nama]').forEach(el => { el.textContent = S.tetapan.nama_kedai; });
  const notis = document.getElementById('notis');
  notis.innerHTML = ralat ? ralatHtml('Produk tidak dapat dimuatkan: ' + ralat)
    : S.contoh ? '<div class="notis">Senarai dan harga di bawah ialah <b>contoh</b>. Senarai sebenar sedang dikemas kini.</div>' : '';
  const percuma = Number(S.tetapan.pos_percuma) || 0;
  if (percuma > 0) document.getElementById('infoPos').textContent = 'Pos percuma untuk belian ' + rm(percuma) + ' ke atas. Kos pos lain dikira ikut berat.';
  // buang item troli yang sudah tiada
  Object.keys(S.troli).forEach(id => { if (!cari(id)) delete S.troli[id]; });
  simpanTroli();
  lukisKategori(); lukisGrid();
  if (/^#p=/.test(location.hash)) bukaProduk(decodeURIComponent(location.hash.slice(3)));
}

/* ---------------- Artikel (laman utama): carousel slide kad 1:1 ----------------
   - 3 kad kelihatan di tablet/komputer, 1 kad di telefon.
   - Kalau semua kad muat: kad di tengah, statik, tiada anak panah.
   - Kalau lebih: gelung tanpa sambungan, anjak satu kad setiap 5 saat, berhenti bila hover/sentuh/fokus.
   - Sentiasa bergerak walaupun peranti set kurangkan animasi (permintaan pemilik). */
function kadBacaan(a, salinan) {
  const href = '/artikel/' + encodeURIComponent(a.slug) + '/';
  const g = a.gambar || a.gambar_besar;
  return '<a class="kad-bacaan" href="' + esc(href) + '"' + (salinan ? ' aria-hidden="true" tabindex="-1" data-salinan="1"' : '') + '>' +
    '<div class="ka-img">' + (g ? '<img src="' + esc(g) + '" alt="" loading="lazy">' : '<span class="ka-ganti" aria-hidden="true">K</span>') + '</div>' +
    '<div class="ka-isi"><h3>' + esc(a.tajuk) + '</h3>' + (a.ringkasan ? '<p>' + esc(a.ringkasan) + '</p>' : '') +
    '<span class="ka-baca">Baca artikel</span></div></a>';
}
function lukisArtikelUtama(senarai) {
  const sek = document.getElementById('artikel');
  if (!sek) return;
  // Backend lama tiada "artikel", atau belum ada artikel diterbitkan → sorok
  const nav = document.getElementById('navArtikel');
  if (!Array.isArray(senarai) || !senarai.length) { sek.hidden = true; if (nav) nav.hidden = true; return; }
  if (nav) nav.hidden = false;
  sek.hidden = false;
  const trek = document.getElementById('artTrek');
  const kawal = document.getElementById('artKawal');
  const L = lukisArtikelUtama;
  const gerakOk = () => true; /* Sentiasa bergerak (permintaan pemilik), walaupun telefon set kurangkan animasi */
  const st = L._st = L._st || { pos: 0, setW: 0, gelung: false, jeda: 0, auto: false, raf: 0, t0: 0, tSambung: 0, tPanah: 0 };

  const langkah = () => { const k = trek.querySelector('.kad-bacaan'); return k ? k.getBoundingClientRect().width + parseFloat(getComputedStyle(trek).columnGap || 16) : 300; };

  // Bina semula trek: satu set dahulu, ukur, gandakan kalau melimpah
  const bina = () => {
    clearInterval(st.raf); st.auto = false;
    trek.classList.remove('trek-tengah', 'gelung');
    trek.innerHTML = senarai.map(a => kadBacaan(a, false)).join('');
    const limpah = trek.scrollWidth > trek.clientWidth + 8;
    st.gelung = limpah && gerakOk();
    if (!limpah) trek.classList.add('trek-tengah');
    if (st.gelung) {
      trek.insertAdjacentHTML('beforeend', senarai.map(a => kadBacaan(a, true)).join(''));
      trek.classList.add('gelung');
      const kad = trek.querySelectorAll('.kad-bacaan');
      st.setW = kad[senarai.length].offsetLeft - kad[0].offsetLeft;
      st.pos = 0; trek.scrollLeft = 0;
    }
    kawal.hidden = !limpah;
    mula();
  };

  const balut = () => { // kekalkan kedudukan dalam julat gelung
    if (!st.gelung || !st.setW) return;
    let x = trek.scrollLeft;
    if (x < 1) x += st.setW;
    else if (x >= st.setW * 2 - trek.clientWidth - 1) x -= st.setW;
    if (x !== trek.scrollLeft) trek.scrollLeft = x;
  };

  // Format slide: setiap 5 saat anjak satu kad (3 kad kelihatan di tablet/komputer)
  const SELANG = 5000;
  const anjak = () => {
    if (!st.gelung) return;
    const l = langkah();
    let x = Math.round(trek.scrollLeft / l) * l;
    if (x + l >= st.setW * 2 - trek.clientWidth - 1) { x -= st.setW; trek.scrollLeft = x; }
    trek.scrollTo({ left: x + l, behavior: 'smooth' });
  };
  function mula() {
    clearInterval(st.raf); st.auto = false;
    if (!st.gelung || st.jeda > 0 || document.hidden || Date.now() < st.tPanah) return;
    st.auto = true; st.raf = setInterval(anjak, SELANG);
  }
  const henti = () => { clearInterval(st.raf); st.auto = false; };
  const sambungNanti = (ms) => { clearTimeout(st.tSambung); st.tSambung = setTimeout(mula, ms); };

  const gerak = arah => {
    const cara = gerakOk() ? 'smooth' : 'auto';
    if (st.gelung) {
      henti();
      if (arah < 0 && trek.scrollLeft - langkah() < 1) trek.scrollLeft += st.setW;
      if (arah > 0 && trek.scrollLeft + langkah() >= st.setW * 2 - trek.clientWidth - 1) trek.scrollLeft -= st.setW;
      trek.scrollBy({ left: arah * langkah(), behavior: cara });
      st.tPanah = Date.now() + 2500; sambungNanti(2600);
      return;
    }
    const hujung = trek.scrollLeft + trek.clientWidth >= trek.scrollWidth - 8;
    if (arah > 0 && hujung) trek.scrollTo({ left: 0, behavior: cara });
    else if (arah < 0 && trek.scrollLeft <= 4) trek.scrollTo({ left: trek.scrollWidth, behavior: cara });
    else trek.scrollBy({ left: arah * langkah(), behavior: cara });
  };
  kawal.onclick = e => { const b = e.target.closest('button'); if (!b) return; gerak(Number(b.dataset.arah)); };

  if (!L._siap) {
    L._siap = true;
    const jeda = () => { st.jeda++; clearTimeout(st.tSambung); henti(); };
    const lepas = ms => { st.jeda = Math.max(0, st.jeda - 1); if (!st.jeda) sambungNanti(ms); };
    trek.addEventListener('mouseenter', jeda);
    trek.addEventListener('mouseleave', () => lepas(400));
    trek.addEventListener('focusin', jeda);
    trek.addEventListener('focusout', () => lepas(800));
    trek.addEventListener('touchstart', jeda, { passive: true });
    trek.addEventListener('touchend', () => lepas(3000), { passive: true });
    trek.addEventListener('touchcancel', () => lepas(3000), { passive: true });
    trek.addEventListener('scroll', () => { clearTimeout(L._tBal); L._tBal = setTimeout(() => L._bal(), 120); }, { passive: true });
    trek.addEventListener('wheel', () => { if (L._st.gelung) { henti(); sambungNanti(2500); } }, { passive: true });
    let tR;
    window.addEventListener('resize', () => { clearTimeout(tR); tR = setTimeout(() => L._bina(), 200); });
    document.addEventListener('visibilitychange', () => document.hidden ? henti() : L._mula());
    if (window.matchMedia) { const mq = matchMedia('(prefers-reduced-motion: reduce)'); (mq.addEventListener ? mq.addEventListener('change', () => L._bina()) : null); }
  }
  L._mula = mula; L._bina = bina; L._bal = balut;
  st.jeda = 0;
  bina();
  // Gambar lazy boleh ubah ukuran kad selepas dimuat: ukur semula sekali
  trek.querySelectorAll('img').forEach(im => { if (!im.complete) im.addEventListener('load', () => { clearTimeout(L._tImg); L._tImg = setTimeout(() => { if (st.gelung) { const k = trek.querySelectorAll('.kad-bacaan'); st.setW = k[senarai.length].offsetLeft - k[0].offsetLeft; } }, 150); }, { once: true }); });
}

/* ---------------- Menu utama (hamburger di telefon) ---------------- */
function pasangMenu() {
  const btn = document.getElementById('btnMenu'), menu = document.getElementById('menuUtama');
  if (!btn || !menu) return;
  const set = buka => {
    menu.classList.toggle('buka', buka);
    btn.setAttribute('aria-expanded', String(buka));
    btn.setAttribute('aria-label', buka ? 'Tutup menu' : 'Buka menu');
  };
  btn.onclick = () => set(btn.getAttribute('aria-expanded') !== 'true');
  menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { set(false); btn.focus(); }
  });
  document.addEventListener('click', e => {
    if (btn.getAttribute('aria-expanded') === 'true' && !menu.contains(e.target) && !btn.contains(e.target)) set(false);
  });
  window.addEventListener('resize', () => { if (window.innerWidth > 760) set(false); });
}

/* ---------------- Slider ---------------- */
function slaidSimpanan() {
  try { const a = JSON.parse(ambil('iks_slider', true) || 'null'); return Array.isArray(a) && a.length ? a : null; } catch (e) { return null; }
}
function pasangSlider(senarai) {
  S.slider = senarai;
  Slider.pasang(document.getElementById('slider'), senarai);
}

function cari(id) { return S.produk.filter(p => String(p.id) === String(id))[0]; }
function habis(p) { return p.stok !== '' && p.stok != null && Number(p.stok) <= 0; }
function maksQty(p) { return p.stok !== '' && p.stok != null ? Math.max(0, Number(p.stok)) : 99; }

/* ---------------- Senarai produk ---------------- */
function lukisKategori() {
  const kat = ['Semua'].concat([...new Set(S.produk.map(p => p.kategori).filter(Boolean))]);
  const el = document.getElementById('kategori');
  el.hidden = kat.length < 3;
  el.innerHTML = kat.map(k => '<button class="chip" type="button" aria-pressed="' + (k === S.kategori) + '" data-k="' + esc(k) + '">' + esc(k) + '</button>').join('');
  el.onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    S.kategori = b.dataset.k; lukisKategori(); lukisGrid();
  };
}

function lukisGrid() {
  const senarai = S.produk.filter(p => S.kategori === 'Semua' || p.kategori === S.kategori);
  const g = document.getElementById('grid');
  if (!senarai.length) {
    const wa = String(S.tetapan.whatsapp || '').replace(/\D/g, '');
    g.innerHTML = '<div class="produk-kosong"><h3>Senarai produk sedang disusun</h3>' +
      '<p>Harga dan gambar setiap produk akan dimasukkan tidak lama lagi. Sementara itu, singgah ke kedai Selasa hingga Ahad, 10 pagi hingga 5 petang' +
      (wa ? ', atau WhatsApp kami untuk tempahan.' : '.') + '</p>' +
      '<div class="deret">' + (wa ? '<a class="btn" href="https://wa.me/' + wa + '" target="_blank" rel="noopener">WhatsApp kedai</a>' : '') +
      '<a class="btn kedua" href="#lokasi">Lokasi kedai</a></div></div>';
    return;
  }
  g.innerHTML = senarai.map(p =>
    '<button type="button" class="kad' + (habis(p) ? ' habis' : '') + '" data-id="' + esc(p.id) + '">' +
      gambarProduk(p, 'foto') +
      (habis(p) ? '<span class="lencana habis">Habis</span>' : S.contoh ? '<span class="lencana">Contoh</span>' : '') +
      '<span class="isi"><h3>' + esc(p.nama) + '</h3><span class="berat">' + esc(berat(p.berat_g)) + '</span>' +
      '<span class="harga">' + rm(hargaSatu(p)) + '</span>' + (adaPakej3(p) ? '<span class="pakej3">' + unitPakej(p) + ' unit ' + rm(unitPakej(p) * p.harga) + '</span>' : '') + '</span>' +
    '</button>').join('');
  g.onclick = e => { const k = e.target.closest('[data-id]'); if (k) bukaProduk(k.dataset.id); };
}

/* ---------------- Modal produk ---------------- */
function bukaProduk(id) {
  const p = cari(id); if (!p) return;
  let q = 1;
  const maks = maksQty(p);
  buka(
    '<div class="modal-produk">' +
      '<div class="dlg-kepala"><h2>' + esc(p.nama) + '</h2><button class="x" type="button" onclick="tutup()" aria-label="Tutup">×</button></div>' +
      gambarProduk(p, 'foto') +
      (S.contoh ? '<p><span class="pil">Contoh</span></p>' : '') +
      '<p class="harga">' + rm(hargaSatu(p)) + ' <span class="kecil">/ ' + esc(berat(p.berat_g)) + '</span></p>' +
      (adaPakej3(p) ? '<p class="pakej3-nota">Beli ' + unitPakej(p) + ' unit: ' + rm(unitPakej(p) * p.harga) + ' (jimat ' + rm(unitPakej(p) * (hargaSatu(p) - p.harga)) + ')</p>' : '') +
      (p.keterangan ? '<p>' + esc(p.keterangan) + '</p>' : '') +
      (p.stok !== '' && p.stok != null && !habis(p) && p.stok <= 10 ? '<p class="kecil">Tinggal ' + esc(p.stok) + ' sahaja.</p>' : '') +
      (habis(p) ? '<div class="mesej ralat">Maaf, produk ini sudah habis stok.</div>' :
      '<div class="deret antara" style="margin-top:1rem">' +
        '<div class="qty"><button type="button" id="qKurang" aria-label="Kurang">−</button><output id="qNilai">1</output><button type="button" id="qTambah" aria-label="Tambah">+</button></div>' +
        '<button class="btn" type="button" id="qMasuk">Masuk troli · <span id="qJum">' + rm(jumlahBaris(p, 1)) + '</span></button>' +
      '</div>') +
    '</div>', 'lebar');
  if (habis(p)) return;
  const set = n => {
    q = Math.max(1, Math.min(maks, n));
    document.getElementById('qNilai').textContent = q;
    document.getElementById('qJum').textContent = rm(jumlahBaris(p, q));
  };
  document.getElementById('qKurang').onclick = () => set(q - 1);
  document.getElementById('qTambah').onclick = () => { if (q >= maks) toast('Stok tinggal ' + maks); set(q + 1); };
  document.getElementById('qMasuk').onclick = () => {
    const ada = S.troli[p.id] || 0;
    S.troli[p.id] = Math.min(maks, ada + q);
    simpanTroli(); tutup(); toast(p.nama + ' dimasukkan ke troli');
  };
}

/* ---------------- Troli ---------------- */
function simpanTroli() {
  simpan('iks_troli', JSON.stringify(S.troli), true);
  const r = ringkasan();
  const b = document.getElementById('bilTroli');
  b.hidden = !r.bil; b.textContent = r.bil;
  document.getElementById('barTroli').hidden = !r.bil;
  document.body.classList.toggle('ada-troli', !!r.bil);
  document.getElementById('barBil').textContent = r.bil;
  document.getElementById('barJum').textContent = rm(r.subtotal);
}

function ringkasan(negeri) {
  let bil = 0, subtotal = 0, beratG = 0; const item = [];
  Object.keys(S.troli).forEach(id => {
    const p = cari(id), q = S.troli[id];
    if (!p || !q) return;
    bil += q; subtotal += jumlahBaris(p, q); beratG += (Number(p.berat_g) || 0) * q;
    item.push({ p: p, qty: q });
  });
  subtotal = Math.round(subtotal * 100) / 100;
  const pos = negeri ? kiraPos(beratG, subtotal, negeri, S.tetapan) : 0;
  return { bil, subtotal, berat: beratG, item, pos, jumlah: Math.round((subtotal + pos) * 100) / 100 };
}

function langkah(n) {
  return '<div class="langkah" aria-label="Langkah ' + n + ' daripada 3">' + [1, 2, 3].map(i => '<span class="' + (i <= n ? 'on' : '') + '"></span>').join('') + '</div>';
}
function kepalaDlg(t) {
  return '<div class="dlg-kepala"><h2>' + esc(t) + '</h2><button class="x" type="button" onclick="tutup()" aria-label="Tutup">×</button></div>';
}

function bukaTroli() {
  const r = ringkasan();
  if (!r.bil) {
    buka(kepalaDlg('Troli anda') + '<p class="kosong">Troli masih kosong.</p><button class="btn penuh" type="button" onclick="tutup()">Pilih kuih</button>');
    return;
  }
  const percuma = Number(S.tetapan.pos_percuma) || 0;
  buka(
    kepalaDlg('Troli anda') + langkah(1) +
    '<ul class="senarai">' + r.item.map(x =>
      '<li>' + gambarProduk(x.p, 'mini') +
        '<div><div class="nm">' + esc(x.p.nama) + '</div><div class="kecil">' + rm(hargaSatu(x.p)) + ' · ' + esc(berat(x.p.berat_g)) + (adaPakej3(x.p) ? (x.qty >= unitPakej(x.p) ? ' · harga pakej dikira' : ' · ' + unitPakej(x.p) + ' unit ' + rm(unitPakej(x.p) * x.p.harga)) : '') + '</div>' +
        '<div class="qty kecil" style="margin-top:.35rem"><button type="button" data-k="-" data-id="' + esc(x.p.id) + '" aria-label="Kurang">−</button><span>' + x.qty +
        '</span><button type="button" data-k="+" data-id="' + esc(x.p.id) + '" aria-label="Tambah">+</button></div></div>' +
        '<b>' + rm(jumlahBaris(x.p, x.qty)) + '</b>' +
      '</li>').join('') + '</ul>' +
    '<div class="ringkas"><div><span>Jumlah barang</span><b>' + rm(r.subtotal) + '</b></div>' +
    '<div class="kecil"><span>Berat anggaran</span><span>' + esc(berat(r.berat)) + '</span></div>' +
    '<div class="kecil"><span>Kos pos</span><span>dikira selepas isi alamat</span></div></div>' +
    (percuma > 0 && r.subtotal < percuma ? '<p class="kecil">Tambah ' + rm(percuma - r.subtotal) + ' lagi untuk pos percuma.</p>' : '') +
    (S.contoh ? '<div class="notis">Ini kedai contoh. Pesanan belum boleh dibuat lagi.</div>' : '') +
    '<div class="deret antara"><button class="btn kedua" type="button" onclick="tutup()">Tambah lagi</button>' +
    '<button class="btn" type="button" id="keBorang"' + (S.contoh ? ' disabled' : '') + '>Seterusnya</button></div>'
  );
  document.querySelector('#dlgIsi .senarai').onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const p = cari(b.dataset.id); const q = S.troli[p.id] || 0;
    if (b.dataset.k === '+') { if (q >= maksQty(p)) { toast('Stok tinggal ' + maksQty(p)); return; } S.troli[p.id] = q + 1; }
    else { if (q <= 1) delete S.troli[p.id]; else S.troli[p.id] = q - 1; }
    simpanTroli(); bukaTroli();
  };
  const k = document.getElementById('keBorang'); if (k) k.onclick = bukaBorang;
}

/* ---------------- Borang penghantaran ---------------- */
function bukaBorang() {
  const c = S.pelanggan;
  buka(
    kepalaDlg('Maklumat penghantaran') + langkah(2) +
    '<form class="borang" id="fBorang" novalidate>' +
      '<label>Nama penuh<input name="nama" autocomplete="name" required value="' + esc(c.nama) + '"></label>' +
      '<label>No. telefon<input name="telefon" type="tel" inputmode="tel" autocomplete="tel" placeholder="cth: 0123456789" required value="' + esc(c.telefon) + '"></label>' +
      '<label>Alamat<textarea name="alamat" autocomplete="street-address" required placeholder="No. rumah, jalan, taman, bandar">' + esc(c.alamat) + '</textarea></label>' +
      '<div class="dua">' +
        '<label>Poskod<input name="poskod" inputmode="numeric" maxlength="5" autocomplete="postal-code" required value="' + esc(c.poskod) + '"></label>' +
        '<label>Negeri<select name="negeri" required><option value="">Pilih…</option>' +
          NEGERI.map(n => '<option' + (n === c.negeri ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></label>' +
      '</div>' +
      '<label>Catatan (pilihan)<input name="catatan" maxlength="200" value="' + esc(c.catatan) + '"></label>' +
      '<div id="posPratonton"></div><div id="ralatBorang"></div>' +
      '<div class="deret antara"><button class="btn kedua" type="button" id="balikTroli">Kembali</button><button class="btn" type="submit">Seterusnya</button></div>' +
    '</form>'
  );
  const f = document.getElementById('fBorang');
  const pratonton = () => {
    const n = f.negeri.value;
    const r = ringkasan(n);
    document.getElementById('posPratonton').innerHTML = n ?
      '<div class="ringkas"><div><span>Barang</span><span>' + rm(r.subtotal) + '</span></div><div><span>Pos (' + esc(berat(r.berat)) + ', ' +
      (zonNegeri(n) === 'ss' ? 'Sabah/Sarawak/Labuan' : 'Semenanjung') + ')</span><span>' + (r.pos ? rm(r.pos) : 'PERCUMA') + '</span></div>' +
      '<div class="jum"><span>Jumlah</span><span>' + rm(r.jumlah) + '</span></div></div>' : '';
  };
  f.negeri.onchange = pratonton; pratonton();
  document.getElementById('balikTroli').onclick = bukaTroli;
  f.onsubmit = e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f));
    Object.keys(d).forEach(k => { d[k] = String(d[k]).trim(); });
    const tel = d.telefon.replace(/[^\d+]/g, '');
    let r = '';
    if (d.nama.length < 2) r = 'Sila isi nama penuh.';
    else if (!/^\+?\d{9,13}$/.test(tel)) r = 'Nombor telefon tidak sah.';
    else if (d.alamat.length < 8) r = 'Sila isi alamat penuh.';
    else if (!/^\d{5}$/.test(d.poskod)) r = 'Poskod mesti 5 digit.';
    else if (!d.negeri) r = 'Sila pilih negeri.';
    document.getElementById('ralatBorang').innerHTML = r ? ralatHtml(r) : '';
    if (r) return;
    d.telefon = tel;
    S.pelanggan = d; simpan('iks_pelanggan', JSON.stringify(d), true);
    bukaBayar();
  };
}

/* ---------------- Ringkasan + bayaran ---------------- */
function bukaBayar() {
  const c = S.pelanggan, r = ringkasan(c.negeri);
  const qr = S.tetapan.qr_url;
  buka(
    kepalaDlg('Semak & bayar') + langkah(3) +
    '<ul class="senarai">' + r.item.map(x => '<li>' + gambarProduk(x.p, 'mini') + '<div><div class="nm">' + esc(x.p.nama) + '</div><div class="kecil">' +
      x.qty + ' unit' + (adaPakej3(x.p) && x.qty >= unitPakej(x.p) ? ' (harga pakej)' : ' × ' + rm(hargaSatu(x.p))) + '</div></div><b>' + rm(jumlahBaris(x.p, x.qty)) + '</b></li>').join('') + '</ul>' +
    '<div class="ringkas"><div><span>Barang</span><span>' + rm(r.subtotal) + '</span></div>' +
      '<div><span>Pos (' + esc(berat(r.berat)) + ')</span><span>' + (r.pos ? rm(r.pos) : 'PERCUMA') + '</span></div>' +
      '<div class="jum"><span>Jumlah</span><span>' + rm(r.jumlah) + '</span></div></div>' +
    '<p class="kecil"><b>Hantar kepada:</b> ' + esc(c.nama) + ', ' + esc(c.telefon) + '<br>' + esc(c.alamat) + ', ' + esc(c.poskod) + ' ' + esc(c.negeri) +
      ' · <a href="#" id="ubahAlamat">Ubah</a></p>' +
    '<div class="qr-kotak">' +
      '<div><b>Imbas DuitNow QR dan bayar tepat</b></div><div class="jum">' + rm(r.jumlah) + '</div>' +
      (qr ? '<img src="' + esc(qr) + '" alt="DuitNow QR ' + esc(S.tetapan.nama_kedai) + '"><a class="kecil" href="' + esc(qr) + '" target="_blank" rel="noopener">Buka gambar QR (untuk simpan)</a>'
          : '<div class="mesej ralat">QR bayaran belum ditetapkan oleh kedai. Sila hubungi kedai sebelum membayar.</div>') +
    '</div>' +
    '<label class="muat" id="kotakBukti"><input type="file" accept="image/*" id="failBukti">' +
      (S.bukti ? '<img src="' + S.bukti + '" alt="Bukti bayaran"><span class="kecil">Ketik untuk tukar gambar</span>' : '<span>Muat naik bukti bayaran</span><span class="kecil">Tangkapan skrin resit bank / e-wallet</span>') +
    '</label>' +
    '<div id="ralatBayar"></div>' +
    '<div class="deret antara" style="margin-top:1rem"><button class="btn kedua" type="button" id="balikBorang">Kembali</button>' +
      '<button class="btn" type="button" id="btnHantar">Hantar pesanan</button></div>'
  );
  document.getElementById('ubahAlamat').onclick = e => { e.preventDefault(); bukaBorang(); };
  document.getElementById('balikBorang').onclick = bukaBorang;
  document.getElementById('failBukti').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { S.bukti = await kecilkanGambar(f, 1400, 0.8); bukaBayar(); }
    catch (x) { document.getElementById('ralatBayar').innerHTML = ralatHtml(x.message); }
  };
  document.getElementById('btnHantar').onclick = () => hantar(r);
}

async function hantar(r) {
  if (S.menghantar) return;
  const ralat = document.getElementById('ralatBayar');
  if (!S.bukti) { ralat.innerHTML = ralatHtml('Sila muat naik bukti bayaran dahulu.'); return; }
  const btn = document.getElementById('btnHantar');
  S.menghantar = true; btn.disabled = true; btn.innerHTML = '<span class="pusing"></span> Menghantar…';
  try {
    const c = S.pelanggan;
    const j = await api('pesan', {
      pelanggan: { nama: c.nama, telefon: c.telefon, alamat: c.alamat, poskod: c.poskod, negeri: c.negeri },
      catatan: c.catatan || '',
      item: r.item.map(x => ({ id: x.p.id, qty: x.qty })),
      jumlahDijangka: r.jumlah,
      bukti: S.bukti
    });
    S.troli = {}; S.bukti = ''; simpanTroli();
    berjaya(j);
  } catch (e) {
    ralat.innerHTML = ralatHtml(e.message);
    btn.disabled = false; btn.textContent = 'Hantar pesanan';
  } finally { S.menghantar = false; }
}

function berjaya(j) {
  const c = S.pelanggan;
  const teks = 'Assalamualaikum ' + (S.tetapan.nama_kedai || IKS.NAMA) + ', saya telah membuat pesanan.\n\n' +
    'No. pesanan: ' + j.no + '\n' +
    j.item.map(i => '• ' + i.nama + ' x' + i.qty + ' = ' + rm(i.harga * i.qty)).join('\n') + '\n' +
    'Pos: ' + (j.kos_pos ? rm(j.kos_pos) : 'PERCUMA') + '\n' +
    'Jumlah: ' + rm(j.jumlah) + '\n\n' +
    'Nama: ' + c.nama + '\nTelefon: ' + c.telefon + '\nAlamat: ' + c.alamat + ', ' + c.poskod + ' ' + c.negeri + '\n\n' +
    'Bukti bayaran telah dimuat naik. Terima kasih!';
  const wa = S.tetapan.whatsapp;
  buka(
    '<div class="berjaya">' +
      '<div class="tanda-ok" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<h2>Terima kasih, pesanan diterima!</h2>' +
      '<p>No. pesanan anda</p><p class="no-pesanan">' + esc(j.no) + '</p>' +
      '<p>Jumlah <b>' + rm(j.jumlah) + '</b>. Status: <span class="pil semak">Menunggu Semakan</span></p>' +
      '<p class="kecil">Kami akan semak bayaran anda dan maklumkan bila barang dipos.</p>' +
      (wa ? '<a class="btn wa penuh" href="' + esc(waLink(wa, teks)) + '" target="_blank" rel="noopener">Hantar butiran ke WhatsApp kedai</a>' : '') +
      '<button class="btn kedua penuh" type="button" style="margin-top:.6rem" onclick="tutup()">Kembali ke kedai</button>' +
    '</div>'
  );
}
