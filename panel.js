/* ============ IKS Kundur Mart – panel.js (kongsi admin & POS) ============ */

/** Skrin log masuk PIN. kunci: kunci sessionStorage; aksi: 'aLogin' / 'kLogin'; selepas(pin, jawapan) */
function skrinPin(el, tajukTeks, kunci, aksi, selepas) {
  const cuba = async (pin, senyap) => {
    try { const j = await api(aksi, { pin: pin }); simpan(kunci, pin); selepas(pin, j); return true; }
    catch (e) { simpan(kunci, null); if (!senyap) throw e; return false; }
  };
  const lukis = () => {
    el.innerHTML =
      '<form class="log-masuk borang" id="fPin">' +
        '<div class="tengah"><img src="../img/ikon.svg" alt="" width="56" height="56" style="margin:0 auto .5rem"><h2>' + esc(tajukTeks) + '</h2></div>' +
        (adaApi() ? '' : '<div class="mesej ralat">GAS_URL dalam config.js belum diisi. Lihat gas/SETUP.md.</div>') +
        '<label>PIN<input class="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>' +
        '<div id="ralatPin"></div>' +
        '<button class="btn penuh" type="submit">Masuk</button>' +
      '</form>';
    const f = document.getElementById('fPin');
    f.pin.focus();
    f.onsubmit = async e => {
      e.preventDefault();
      const b = f.querySelector('button'); b.disabled = true; b.innerHTML = '<span class="pusing"></span>';
      try { await cuba(f.pin.value.trim()); }
      catch (x) { document.getElementById('ralatPin').innerHTML = ralatHtml(x.message); b.disabled = false; b.textContent = 'Masuk'; }
    };
  };
  const ada = ambil(kunci);
  if (ada) {
    el.innerHTML = '<p class="kosong"><span class="pusing"></span> Memuatkan…</p>';
    cuba(ada, true).then(ok => { if (!ok) lukis(); });
  } else lukis();
}

/* ---------------- Laporan: harian / mingguan / bulanan ---------------- */
const TEMPOH = [['hari', 'Harian'], ['minggu', 'Mingguan'], ['bulan', 'Bulanan']];

function julatTeks(j) {
  if (j.tempoh === 'bulan') {
    const b = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
    const [y, m] = j.dari.split('-'); return b[Number(m) - 1] + ' ' + y;
  }
  return j.dari === j.hingga ? tarikhPapar(j.dari) : tarikhPapar(j.dari) + ' – ' + tarikhPapar(j.hingga);
}

async function lukisLaporan(el, aksi, pin, tarikh, tempoh) {
  tarikh = tarikh || hariIniMY(); tempoh = tempoh || 'hari';
  const bolehThermal = typeof Pencetak !== 'undefined';
  el.innerHTML =
    '<div class="laporan-kepala">' +
      '<h2>Laporan jualan</h2>' +
      '<div class="tab-tempoh" role="tablist">' + TEMPOH.map(t => '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (t[0] === tempoh) + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div class="deret"><input type="date" id="tLaporan" value="' + esc(tarikh) + '" aria-label="Pilih tarikh">' +
      '<button class="btn kecil" type="button" id="pdfLaporan" disabled>Muat turun PDF</button>' +
      (bolehThermal ? '<button class="btn kedua kecil" type="button" id="thermalLaporan" disabled>Cetak ringkasan</button>' : '') +
      '</div>' +
    '</div>' +
    '<div id="isiLaporan"><p class="kosong"><span class="pusing"></span> Memuatkan…</p></div>';
  document.getElementById('tLaporan').onchange = e => lukisLaporan(el, aksi, pin, e.target.value || hariIniMY(), tempoh);
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => lukisLaporan(el, aksi, pin, document.getElementById('tLaporan').value, b.dataset.t));
  const isi = document.getElementById('isiLaporan');
  let j;
  try {
    j = await api(aksi, { pin: pin, tarikh: tarikh, tempoh: tempoh });
    // Backend yang hanya ada laporan harian: kumpul hari demi hari di pelayar
    if (!j.dari) j = tempoh === 'hari' ? Object.assign(j, { tempoh: 'hari', dari: j.tarikh, hingga: j.tarikh, harian: [] })
      : await laporanKumpul(aksi, pin, tarikh, tempoh, isi);
  }
  catch (e) { isi.innerHTML = ralatHtml(e.message); return; }
  const on = j.online, ka = j.kaunter;
  const jadual = (kepala, baris, kosong) => baris.length
    ? '<div class="jadual-skrol"><table><thead><tr>' + kepala.map(k => '<th' + (k[1] ? ' class="n"' : '') + '>' + k[0] + '</th>').join('') + '</tr></thead><tbody>' +
      baris.map(r => '<tr>' + r.map((c, i) => '<td' + (kepala[i][1] ? ' class="n"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'
    : '<p class="kecil">' + kosong + '</p>';
  const berbilangHari = j.tempoh !== 'hari';
  isi.innerHTML =
    '<p class="kecil julat-laporan">' + esc(julatTeks(j)) + '</p>' +
    '<div class="stat">' +
      '<div><small>Jumlah keseluruhan</small><b>' + rm(j.jumlah_besar) + '</b><small>' + (on.bil + ka.bil) + ' transaksi</small></div>' +
      '<div><small>Online dibayar (' + on.bil + ')</small><b>' + rm(on.jumlah) + '</b><small>barang ' + rm(on.barang) + ', pos ' + rm(on.pos) + '</small></div>' +
      '<div><small>Kaunter (' + ka.bil + ')</small><b>' + rm(ka.jumlah) + '</b><small>tunai ' + rm(ka.tunai) + ', QR ' + rm(ka.qr) + '</small></div>' +
    '</div>' +
    (berbilangHari ? '<div class="kotak"><h3>Ikut hari</h3>' + jadual([['Tarikh'], ['Transaksi', 1], ['Online', 1], ['Kaunter', 1], ['Jumlah', 1]],
      j.harian.map(h => [esc(tarikhPapar(h.tarikh)), h.bil, rm(h.online), rm(h.kaunter), '<b>' + rm(h.jumlah) + '</b>']), 'Tiada jualan.') + '</div>' : '') +
    '<div class="kotak"><h3>Ikut produk</h3>' + jadual([['Produk'], ['Online', 1], ['Kaunter', 1], ['Jualan', 1]],
      j.item.map(i => [esc(i.nama), i.online, i.kaunter, rm(i.jumlah)]), 'Tiada jualan.') + '</div>' +
    '<div class="kotak"><h3>Pesanan online dibayar</h3>' + jadual([['No'], ['Tarikh'], ['Nama'], ['Status'], ['Jumlah', 1]],
      j.senarai_online.map(o => [esc(o.no), esc(tarikhPapar(o.tarikh || j.dari)), esc(o.nama), esc(o.status), rm(o.jumlah)]), 'Tiada.') + '</div>' +
    '<div class="kotak"><h3>Jualan kaunter</h3>' + jadual([['No'], ['Tarikh'], ['Masa'], ['Bayaran'], ['Jumlah', 1]],
      j.senarai_kaunter.map(o => [esc(o.no), esc(tarikhPapar(o.tarikh || j.dari)), esc(o.masa), o.bayaran === 'QR' ? 'DuitNow QR' : 'Tunai', rm(o.jumlah)]), 'Tiada.') + '</div>';

  const bPdf = document.getElementById('pdfLaporan');
  bPdf.disabled = false;
  bPdf.onclick = async () => {
    bPdf.disabled = true; bPdf.innerHTML = '<span class="pusing"></span> PDF…';
    try { await pdfLaporan(j); } catch (e) { alert('PDF gagal: ' + e.message); }
    bPdf.disabled = false; bPdf.textContent = 'Muat turun PDF';
  };
  const bT = document.getElementById('thermalLaporan');
  if (bT) {
    bT.disabled = false;
    bT.onclick = async () => {
      const t = Pencetak.tetapan();
      const tajuk = 'LAPORAN ' + (j.tempoh === 'bulan' ? 'BULANAN' : j.tempoh === 'minggu' ? 'MINGGUAN' : 'HARIAN');
      try {
        await Pencetak.cetak(Pencetak.baitLaporan(j, t.lebar, tajuk), () => {
          const c = document.getElementById('cetak');
          document.body.classList.toggle('kertas-80', t.lebar >= 80);
          c.innerHTML = '<div class="resit"><h3>' + esc(IKS.NAMA) + '</h3><div class="t">' + tajuk + '<br>' + esc(julatTeks(j)) + '</div><hr>' +
            '<table><tbody><tr><td><b>Jumlah</b></td><td class="n"><b>' + rm(j.jumlah_besar) + '</b></td></tr>' +
            '<tr><td>Online (' + on.bil + ')</td><td class="n">' + rm(on.jumlah) + '</td></tr>' +
            '<tr><td>Kaunter (' + ka.bil + ')</td><td class="n">' + rm(ka.jumlah) + '</td></tr>' +
            '<tr><td>Tunai</td><td class="n">' + rm(ka.tunai) + '</td></tr><tr><td>DuitNow QR</td><td class="n">' + rm(ka.qr) + '</td></tr></tbody></table><hr>' +
            '<table><tbody>' + j.item.map(i => '<tr><td>' + esc(i.nama) + ' (' + (i.online + i.kaunter) + ')</td><td class="n">' + rm(i.jumlah) + '</td></tr>').join('') + '</tbody></table></div>';
          window.print(); setTimeout(() => { c.innerHTML = ''; }, 500);
        });
      } catch (e) { alert(e.message); }
    };
  }
}

/* Julat minggu (Isnin–Ahad) atau bulan bagi tarikh yyyy-mm-dd */
function julatTempoh(tarikh, tempoh) {
  const [y, m, d] = tarikh.split('-').map(Number);
  const f = t => t.toISOString().slice(0, 10);
  if (tempoh === 'minggu') {
    const t = new Date(Date.UTC(y, m - 1, d)), isnin = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 864e5);
    return { dari: f(isnin), hingga: f(new Date(isnin.getTime() + 6 * 864e5)) };
  }
  return { dari: f(new Date(Date.UTC(y, m - 1, 1))), hingga: f(new Date(Date.UTC(y, m, 0))) };
}

/** Gabung laporan harian menjadi laporan mingguan/bulanan. */
async function laporanKumpul(aksi, pin, tarikh, tempoh, isi) {
  const J = julatTempoh(tarikh, tempoh), hariIni = hariIniMY();
  const hari = [];
  for (let t = new Date(J.dari + 'T00:00:00Z'); t.toISOString().slice(0, 10) <= J.hingga; t = new Date(t.getTime() + 864e5)) {
    const k = t.toISOString().slice(0, 10); if (k <= hariIni) hari.push(k);
  }
  const hasil = [];
  for (let i = 0; i < hari.length; i += 6) {
    if (isi) isi.innerHTML = '<p class="kosong"><span class="pusing"></span> Mengumpul ' + Math.min(i + 6, hari.length) + ' / ' + hari.length + ' hari…</p>';
    const r = await Promise.all(hari.slice(i, i + 6).map(k => api(aksi, { pin: pin, tarikh: k })));
    hasil.push(...r);
  }
  const b = x => Math.round(x * 100) / 100;
  const out = { tempoh: tempoh, tarikh: J.dari, dari: J.dari, hingga: J.hingga,
    online: { bil: 0, barang: 0, pos: 0, jumlah: 0 }, kaunter: { bil: 0, tunai: 0, qr: 0, jumlah: 0 },
    item: [], harian: [], jumlah_besar: 0, senarai_online: [], senarai_kaunter: [] };
  const ikut = {};
  hasil.forEach((h, i) => {
    ['bil', 'barang', 'pos', 'jumlah'].forEach(k => { out.online[k] += Number(h.online[k]) || 0; });
    ['bil', 'tunai', 'qr', 'jumlah'].forEach(k => { out.kaunter[k] += Number(h.kaunter[k]) || 0; });
    (h.item || []).forEach(x => {
      if (!ikut[x.nama]) ikut[x.nama] = { nama: x.nama, online: 0, kaunter: 0, jumlah: 0 };
      ikut[x.nama].online += x.online; ikut[x.nama].kaunter += x.kaunter; ikut[x.nama].jumlah += x.jumlah;
    });
    (h.senarai_online || []).forEach(o => out.senarai_online.push(Object.assign({ tarikh: hari[i] }, o)));
    (h.senarai_kaunter || []).forEach(o => out.senarai_kaunter.push(Object.assign({ tarikh: hari[i] }, o)));
    const bil = h.online.bil + h.kaunter.bil;
    if (bil) out.harian.push({ tarikh: hari[i], online: b(h.online.jumlah), kaunter: b(h.kaunter.jumlah), bil: bil, jumlah: b(h.jumlah_besar) });
  });
  [out.online, out.kaunter].forEach(o => Object.keys(o).forEach(k => { if (k !== 'bil') o[k] = b(o[k]); }));
  out.item = Object.keys(ikut).map(k => Object.assign(ikut[k], { jumlah: b(ikut[k].jumlah) })).sort((a, c) => c.jumlah - a.jumlah);
  out.jumlah_besar = b(out.online.jumlah + out.kaunter.jumlah);
  return out;
}

/* ---------- PDF (jsPDF, dimuat bila perlu) ---------- */
function muatSkrip(src) {
  return new Promise((ok, gagal) => {
    if (document.querySelector('script[src="' + src + '"]')) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Tak dapat muat ' + src.split('/').pop() + '. Semak internet.'));
    document.head.appendChild(s);
  });
}

async function pdfLaporan(j) {
  await muatSkrip('/lib/jspdf.umd.min.js');
  await muatSkrip('/lib/jspdf.plugin.autotable.min.js');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16;
  const COKLAT = [91, 52, 32], EMAS = [200, 150, 46], KELABU = [122, 106, 92];
  const wang = v => 'RM' + (Number(v) || 0).toFixed(2);
  const nama = { hari: 'Harian', minggu: 'Mingguan', bulan: 'Bulanan' }[j.tempoh] || 'Harian';
  const teks = s => String(s == null ? '' : s).replace(/[–—]/g, '-');

  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.setTextColor(...COKLAT);
  doc.text(IKS.NAMA, M, 20);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...KELABU);
  doc.text(doc.splitTextToSize(IKS.ALAMAT, 120), M, 26);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(...COKLAT);
  doc.text('Laporan Jualan ' + nama, W - M, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  doc.text(teks(julatTeks(j)), W - M, 26, { align: 'right' });
  doc.setDrawColor(...EMAS); doc.setLineWidth(0.6); doc.line(M, 34, W - M, 34);

  // Ringkasan: 3 kotak
  const kotak = [
    ['Jumlah keseluruhan', wang(j.jumlah_besar), (j.online.bil + j.kaunter.bil) + ' transaksi'],
    ['Online dibayar (' + j.online.bil + ')', wang(j.online.jumlah), 'barang ' + wang(j.online.barang) + ', pos ' + wang(j.online.pos)],
    ['Kaunter (' + j.kaunter.bil + ')', wang(j.kaunter.jumlah), 'tunai ' + wang(j.kaunter.tunai) + ', QR ' + wang(j.kaunter.qr)]
  ];
  const kw = (W - 2 * M - 8) / 3;
  kotak.forEach((k, i) => {
    const x = M + i * (kw + 4);
    doc.setDrawColor(230, 214, 184); doc.setLineWidth(0.3); doc.roundedRect(x, 40, kw, 24, 2, 2);
    doc.setFontSize(8); doc.setTextColor(...KELABU); doc.text(k[0], x + 4, 46);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.setTextColor(...COKLAT); doc.text(k[1], x + 4, 54);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...KELABU); doc.text(k[2], x + 4, 60);
  });

  let y = 72;
  const gaya = {
    theme: 'grid', margin: { left: M, right: M },
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 1.8, lineColor: [230, 214, 184], lineWidth: 0.2, textColor: [40, 30, 20] },
    headStyles: { fillColor: [244, 231, 207], textColor: COKLAT, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [255, 250, 241] }
  };
  const seksyen = (tajuk, head, body, kanan, kaki) => {
    if (y > 260) { doc.addPage(); y = 20; }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...COKLAT); doc.text(tajuk, M, y);
    if (!body.length) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...KELABU); doc.text('Tiada.', M, y + 6); y += 14; return;
    }
    const col = {}; kanan.forEach(i => { col[i] = { halign: 'right' }; });
    doc.autoTable(Object.assign({}, gaya, { startY: y + 3, head: [head], body: body, columnStyles: col, foot: kaki ? [kaki] : undefined,
      footStyles: { fillColor: [244, 231, 207], textColor: COKLAT, fontStyle: 'bold' },
      didParseCell: d => { if (kanan.indexOf(d.column.index) >= 0) d.cell.styles.halign = 'right'; } }));
    y = doc.lastAutoTable.finalY + 10;
  };

  if (j.tempoh !== 'hari') {
    seksyen('Ikut hari', ['Tarikh', 'Transaksi', 'Online', 'Kaunter', 'Jumlah'],
      j.harian.map(h => [tarikhPapar(h.tarikh), h.bil, wang(h.online), wang(h.kaunter), wang(h.jumlah)]), [1, 2, 3, 4],
      ['Jumlah', j.online.bil + j.kaunter.bil, wang(j.online.jumlah), wang(j.kaunter.jumlah), wang(j.jumlah_besar)]);
  }
  seksyen('Ikut produk', ['Produk', 'Online', 'Kaunter', 'Jualan'],
    j.item.map(i => [teks(i.nama), i.online, i.kaunter, wang(i.jumlah)]), [1, 2, 3]);
  seksyen('Pesanan online dibayar', ['No', 'Tarikh', 'Nama', 'Status', 'Jumlah'],
    j.senarai_online.map(o => [o.no, tarikhPapar(o.tarikh || j.dari), teks(o.nama), teks(o.status), wang(o.jumlah)]), [4]);
  seksyen('Jualan kaunter', ['No', 'Tarikh', 'Masa', 'Bayaran', 'Jumlah'],
    j.senarai_kaunter.map(o => [o.no, tarikhPapar(o.tarikh || j.dari), o.masa, o.bayaran === 'QR' ? 'DuitNow QR' : 'Tunai', wang(o.jumlah)]), [4]);

  const bil = doc.getNumberOfPages();
  for (let i = 1; i <= bil; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...KELABU);
    doc.text('Dijana ' + tarikhPapar(hariIniMY()) + ' dari ikskundurmart.com', M, 290);
    doc.text('Muka ' + i + ' / ' + bil, W - M, 290, { align: 'right' });
  }
  doc.save('laporan-' + j.tempoh + '-' + j.dari + '.pdf');
}
