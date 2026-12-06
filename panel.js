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

/** Laporan harian (pesanan online dibayar + jualan kaunter) */
async function lukisLaporan(el, aksi, pin, tarikh) {
  tarikh = tarikh || hariIniMY();
  el.innerHTML =
    '<div class="deret antara" style="margin-bottom:1rem"><h2 style="margin:0">Laporan harian</h2>' +
    '<div class="deret"><input type="date" id="tLaporan" value="' + esc(tarikh) + '" style="width:auto">' +
    '<button class="btn kedua kecil" type="button" id="cetakLaporan">Cetak</button></div></div>' +
    '<div id="isiLaporan"><p class="kosong"><span class="pusing"></span> Memuatkan…</p></div>';
  document.getElementById('tLaporan').onchange = e => lukisLaporan(el, aksi, pin, e.target.value);
  const isi = document.getElementById('isiLaporan');
  let j;
  try { j = await api(aksi, { pin: pin, tarikh: tarikh }); }
  catch (e) { isi.innerHTML = ralatHtml(e.message); return; }
  const on = j.online, ka = j.kaunter;
  const html =
    '<div class="resit-laporan">' +
    '<p class="kecil">Tarikh: <b>' + esc(tarikhPapar(j.tarikh)) + '</b></p>' +
    '<div class="stat">' +
      '<div><small>Jumlah keseluruhan</small><b>' + rm(j.jumlah_besar) + '</b></div>' +
      '<div><small>Online dibayar (' + on.bil + ')</small><b>' + rm(on.jumlah) + '</b><small>barang ' + rm(on.barang) + ' · pos ' + rm(on.pos) + '</small></div>' +
      '<div><small>Kaunter (' + ka.bil + ')</small><b>' + rm(ka.jumlah) + '</b><small>tunai ' + rm(ka.tunai) + ' · QR ' + rm(ka.qr) + '</small></div>' +
    '</div>' +
    '<div class="kotak"><h3>Ikut produk</h3>' + (j.item.length ?
      '<table><thead><tr><th>Produk</th><th class="n">Online</th><th class="n">Kaunter</th><th class="n">Jualan</th></tr></thead><tbody>' +
      j.item.map(i => '<tr><td>' + esc(i.nama) + '</td><td class="n">' + i.online + '</td><td class="n">' + i.kaunter + '</td><td class="n">' + rm(i.jumlah) + '</td></tr>').join('') +
      '</tbody></table>' : '<p class="kecil">Tiada jualan.</p>') + '</div>' +
    '<div class="kotak"><h3>Pesanan online dibayar</h3>' + (j.senarai_online.length ?
      '<table><tbody>' + j.senarai_online.map(o => '<tr><td>' + esc(o.no) + '</td><td>' + esc(o.nama) + '</td><td>' + esc(o.status) + '</td><td class="n">' + rm(o.jumlah) + '</td></tr>').join('') + '</tbody></table>'
      : '<p class="kecil">Tiada.</p>') + '</div>' +
    '<div class="kotak"><h3>Jualan kaunter</h3>' + (j.senarai_kaunter.length ?
      '<table><tbody>' + j.senarai_kaunter.map(o => '<tr><td>' + esc(o.no) + '</td><td>' + esc(o.masa) + '</td><td>' + esc(o.bayaran) + '</td><td class="n">' + rm(o.jumlah) + '</td></tr>').join('') + '</tbody></table>'
      : '<p class="kecil">Tiada.</p>') + '</div>' +
    '</div>';
  isi.innerHTML = html;
  document.getElementById('cetakLaporan').onclick = () => {
    const c = document.getElementById('cetak');
    c.innerHTML = '<div class="resit" style="max-width:none"><h3>' + esc(IKS.NAMA) + ' – Laporan ' + esc(tarikhPapar(j.tarikh)) + '</h3><hr>' +
      isi.innerHTML.replace(/class="stat"/, 'class="stat" style="display:block"') + '</div>';
    window.print();
    setTimeout(() => { c.innerHTML = ''; }, 500);
  };
}
