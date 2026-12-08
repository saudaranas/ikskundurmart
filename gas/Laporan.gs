function julatLaporan(tarikh, tempoh) {
  var hari = /^\d{4}-\d{2}-\d{2}$/.test(String(tarikh || '')) ? String(tarikh) : hariIni();
  var p = hari.split('-'), y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
  var f = function (t) { return Utilities.formatDate(t, 'UTC', 'yyyy-MM-dd'); };
  if (tempoh === 'minggu') {
    var t = new Date(Date.UTC(y, m - 1, d));
    var isnin = new Date(t.getTime() - ((t.getUTCDay() + 6) % 7) * 864e5);
    return { tempoh: 'minggu', dari: f(isnin), hingga: f(new Date(isnin.getTime() + 6 * 864e5)) };
  }
  if (tempoh === 'bulan') return { tempoh: 'bulan', dari: f(new Date(Date.UTC(y, m - 1, 1))), hingga: f(new Date(Date.UTC(y, m, 0))) };
  return { tempoh: 'hari', dari: hari, hingga: hari };
}

function laporan(tarikh, tempoh) {
  var J = julatLaporan(tarikh, tempoh);
  var dalam = function (v) { var s = String(v || '').slice(0, 10); return s >= J.dari && s <= J.hingga; };
  var ikutItem = {}, ikutHari = {};
  var hariK = function (s) { var k = String(s).slice(0, 10); if (!ikutHari[k]) ikutHari[k] = { tarikh: k, online: 0, kaunter: 0, bil: 0 }; return ikutHari[k]; };
  var tambahItem = function (item, saluran) {
    item.forEach(function (i) {
      if (!ikutItem[i.nama]) ikutItem[i.nama] = { nama: i.nama, online: 0, kaunter: 0, jumlah: 0 };
      ikutItem[i.nama][saluran] += nombor(i.qty);
      ikutItem[i.nama].jumlah += nombor(i.qty) * nombor(i.harga);
    });
  };
  var online = baca('Pesanan').filter(function (r) { return (r.status === STATUS.BAYAR || r.status === STATUS.HANTAR) && dalam(r.tarikh_bayar); });
  var on = { bil: online.length, barang: 0, pos: 0, jumlah: 0 };
  online.forEach(function (r) {
    on.barang += nombor(r.subtotal); on.pos += nombor(r.kos_pos); on.jumlah += nombor(r.jumlah);
    var h = hariK(r.tarikh_bayar); h.online += nombor(r.jumlah); h.bil++;
    tambahItem(bacaItem(r.item), 'online');
  });
  var jualan = baca('Jualan').filter(function (r) { return r.no && dalam(r.tarikh); });
  var ka = { bil: jualan.length, tunai: 0, qr: 0, jumlah: 0 };
  jualan.forEach(function (r) {
    var j = nombor(r.jumlah);
    ka.jumlah += j; if (r.bayaran === 'QR') ka.qr += j; else ka.tunai += j;
    var h = hariK(r.tarikh); h.kaunter += j; h.bil++;
    tambahItem(bacaItem(r.item), 'kaunter');
  });
  [on, ka].forEach(function (o) { Object.keys(o).forEach(function (k) { if (k !== 'bil') o[k] = bundar(o[k]); }); });
  var item = Object.keys(ikutItem).map(function (k) { var i = ikutItem[k]; i.jumlah = bundar(i.jumlah); return i; });
  item.sort(function (a, b) { return b.jumlah - a.jumlah; });
  var harian = Object.keys(ikutHari).sort().map(function (k) {
    var h = ikutHari[k]; h.online = bundar(h.online); h.kaunter = bundar(h.kaunter); h.jumlah = bundar(h.online + h.kaunter); return h;
  });
  return {
    tarikh: J.dari, tempoh: J.tempoh, dari: J.dari, hingga: J.hingga,
    online: on, kaunter: ka, item: item, harian: harian, jumlah_besar: bundar(on.jumlah + ka.jumlah),
    senarai_online: online.map(function (r) { return { no: r.no, tarikh: String(r.tarikh_bayar).slice(0, 10), nama: r.nama, jumlah: nombor(r.jumlah), status: r.status }; }),
    senarai_kaunter: jualan.map(function (r) { return { no: r.no, tarikh: String(r.tarikh).slice(0, 10), masa: String(r.tarikh).slice(11, 16), jumlah: nombor(r.jumlah), bayaran: r.bayaran }; })
  };
}
