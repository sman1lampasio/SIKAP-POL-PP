/**
 * SIKAP Satpol PP Provinsi Sulawesi Tengah - Backend Google Apps Script
 * Mendukung akses langsung via HtmlService maupun REST JSON API (doPost)
 * untuk frontend React yang di-host di Cloudflare Pages.
 */
const KOL = {
  realisasi: ['sid', 'bulan', 'kinerja', 'keuangan', 'bukti', 'kendala', 'tindak', 'at', 'at0'],
  verifikasi: ['status', 'catatan', 'stamp'],
  sakip: ['nilai', 'bukti'],
  narasi: ['capaian', 'kendala', 'solusi', 'efisiensi'],
  iku: ['nilai'],
  bku: ['keuangan', 'sumber', 'at', 'n'],
  bkurule: ['k', 'sid'],
  lra: ['real', 'pagu', 'bln', 'sumber', 'at'],
};

const ANGKA = ['bulan', 'kinerja', 'keuangan', 'at', 'at0', 'stamp', 'nilai', 'n', 'real', 'pagu', 'bln'];

const HAK = {
  admin: Object.keys(KOL),
  operator: ['realisasi', 'narasi', 'iku'],
  keuangan: ['bku', 'bkurule', 'lra'],
  verifikator: ['verifikasi', 'sakip'],
  pimpinan: [],
};

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, service: 'SIKAP Satpol PP Sulteng API', tahun: 2027 })
  ).setMimeType(ContentService.MimeType.JSON);
}

/**
 * Endpoint JSON API untuk frontend Cloudflare Pages.
 * Gunakan Content-Type: text/plain;charset=utf-8 dari browser agar tidak memicu preflight CORS.
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;
    const token = body.token || '';
    let result;

    if (action === 'masuk') {
      result = masuk(body.username, body.password);
    } else if (action === 'ambil') {
      result = ambil(token);
    } else if (action === 'simpan') {
      result = simpan(token, body.col, body.id, body.data);
    } else if (action === 'simpanBanyak') {
      result = simpanBanyak(token, body.daftar, body.bulanBKU);
    } else {
      throw new Error('Aksi tidak dikenali: ' + action);
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, data: result })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String((err && err.message) || err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('SIKAP')
    .addItem('Tambah / reset pengguna', 'tambahPengguna')
    .addToUi();
}

function sheet_(n) {
  const s = SpreadsheetApp.getActive().getSheetByName(n);
  if (!s) throw new Error('Sheet "' + n + '" tidak ditemukan.');
  return s;
}

function baca_(n) {
  const v = sheet_(n).getDataRange().getValues();
  const h = v.shift();
  return v.filter(r => r[0] !== '').map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

function hash_(salt, pw) {
  return Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8)
  );
}

function tambahPengguna() {
  const ui = SpreadsheetApp.getUi();
  const tanya = t => {
    const r = ui.prompt(t, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) throw new Error('Dibatalkan');
    return r.getResponseText().trim();
  };
  const u = tanya('Nama pengguna (tanpa spasi)').toLowerCase();
  const nama = tanya('Nama lengkap');
  const peran = tanya('Peran: admin / operator / keuangan / verifikator / pimpinan').toLowerCase();
  const bidang = tanya('Bidang: Tibum / Binmas / Linmas / Penegakan Perda / Damkar / Sekretariat (kosongkan = semua)');
  const pw = tanya('Kata sandi (minimal 8 karakter)');
  if (!u || !HAK[peran] || pw.length < 8) {
    return ui.alert('Nama pengguna kosong, peran salah, atau sandi kurang dari 8 karakter.');
  }
  if (bidang && !baca_('Bidang').some(b => b.kode === bidang)) {
    return ui.alert('Bidang tidak dikenal.');
  }
  const sh = sheet_('Pengguna');
  const salt = Utilities.getUuid();
  const i = sh.getDataRange().getValues().findIndex(r => r[0] === u);
  const baris = [u, nama, peran, bidang, salt, hash_(salt, pw)].map(teks_);
  sh.getRange(i < 0 ? sh.getLastRow() + 1 : i + 1, 1, 1, 6).setValues([baris]);
  ui.alert('Pengguna "' + u + '" tersimpan.');
}

function masuk(u, pw) {
  u = String(u || '').trim().toLowerCase();
  const c = CacheService.getScriptCache();
  const gagal = +c.get('gagal:' + u) || 0;
  if (gagal >= 5) throw new Error('Terlalu banyak percobaan. Coba lagi 15 menit lagi.');
  const p = baca_('Pengguna').find(x => x.username === u);
  if (!p || hash_(p.salt, pw) !== p.hash) {
    c.put('gagal:' + u, String(gagal + 1), 900);
    throw new Error('Nama pengguna atau sandi salah.');
  }
  const token = Utilities.getUuid();
  c.put('sesi:' + token, u, 21600);
  return token;
}

function user_(token) {
  const u = CacheService.getScriptCache().get('sesi:' + token);
  const p = u && baca_('Pengguna').find(x => x.username === u);
  if (!p) throw new Error('SESI: Sesi berakhir, silakan masuk kembali.');
  return { username: p.username, nama: p.nama, peran: p.peran, bidang: p.bidang, hak: HAK[p.peran] || [] };
}

function ambil(token) {
  const user = user_(token);
  const data = {};
  Object.keys(KOL).forEach(col => {
    data[col] = {};
    baca_(col).forEach(r => {
      const d = {};
      KOL[col].forEach(k => (d[k] = ANGKA.includes(k) ? (r[k] === '' ? null : Number(r[k])) : String(r[k])));
      data[col][r.id] = d;
    });
  });
  const ind = baca_('Indikator');
  const peta = x => ({ id: x.id, b: x.bidang, s: x.sasaran, i: x.indikator, t: String(x.target), n: x.nama, pj: x.pj });
  return {
    user,
    data,
    BN: Object.fromEntries(baca_('Bidang').map(b => [b.kode, b.nama])),
    D: {
      P: ind.filter(x => x.jenis === 'Program').map(peta),
      K: ind.filter(x => x.jenis === 'Kegiatan').map(peta),
      S: baca_('SubKegiatan').map(x => ({
        id: x.id,
        b: x.bidang,
        o: x.output,
        i: x.indikator,
        n: x.nama,
        u: x.satuan,
        t: Number(x.target),
        a: Number(x.pagu),
        pj: x.pj,
      })),
    },
  };
}

function teks_(v) {
  return typeof v === 'string' && v !== '' ? "'" + v.slice(0, 5000) : v;
}

function tulis_(col, id, d) {
  const sh = sheet_(col);
  const last = sh.getLastRow();
  const ids = last > 1 ? sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0])) : [];
  const i = ids.indexOf(id);
  const baris = [id].concat(KOL[col].map(k => (d[k] == null ? '' : d[k])), d._oleh, new Date()).map(teks_);
  sh.getRange(i < 0 ? last + 1 : i + 2, 1, 1, baris.length).setValues([baris]);
}

function lama_(col, id) {
  return baca_(col).find(r => String(r.id) === id);
}

function bidangDari_(col, id) {
  if (col === 'realisasi' || col === 'verifikasi') {
    const s = baca_('SubKegiatan').find(x => x.id === id.split('-')[0]);
    return s && s.bidang;
  }
  if (col === 'iku') {
    const x = baca_('Indikator').find(x => x.id === id);
    return x && x.bidang;
  }
  return id.split('-')[0].replace(/_/g, ' ');
}

function periksa_(user, col, id, d) {
  if (!KOL[col] || !user.hak.includes(col)) throw new Error('Peran Anda tidak berhak mengubah data ini.');
  if (user.bidang && !['bku', 'bkurule', 'lra'].includes(col) && bidangDari_(col, id) !== user.bidang) {
    throw new Error('Anda hanya berhak atas bidang ' + user.bidang + '.');
  }
  const x = { _oleh: user.username };
  KOL[col].forEach(k => {
    const v = d[k];
    if (ANGKA.includes(k)) {
      x[k] = v == null || v === '' ? null : Number(v);
      if (x[k] !== null && !(x[k] >= 0)) throw new Error('Angka tidak valid: ' + k);
    } else {
      x[k] = String(v == null ? '' : v);
    }
  });
  return x;
}

function kunci_(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(30000);
  try {
    const r = fn();
    SpreadsheetApp.flush();
    return r;
  } finally {
    l.releaseLock();
  }
}

function simpan(token, col, id, d) {
  const user = user_(token);
  id = String(id);
  return kunci_(() => {
    const x = periksa_(user, col, id, d);
    if (col === 'realisasi') {
      if (!/^s\w+-([1-9]|1[0-2])$/.test(id) || !bidangDari_(col, id)) throw new Error('ID tidak valid.');
      const o = lama_(col, id);
      const now = Date.now();
      x.sid = id.split('-')[0];
      x.bulan = +id.split('-')[1];
      x.at = now;
      x.at0 = o ? Number(o.at0 || o.at) : now;
    }
    if (col === 'verifikasi') {
      const r = lama_('realisasi', id);
      if (!r || Number(r.at) !== x.stamp) throw new Error('Data realisasi sudah berubah. Muat ulang dulu.');
      if (!['disetujui', 'dikembalikan'].includes(x.status)) throw new Error('Status tidak valid.');
    }
    if (col === 'sakip' && !(x.nilai >= 0 && x.nilai <= 100)) throw new Error('Nilai harus 0 sampai 100.');
    tulis_(col, id, x);
    delete x._oleh;
    return x;
  });
}

function simpanBanyak(token, daftar, bulanBKU) {
  const user = user_(token);
  return kunci_(() => {
    daftar.map(w => [w[0], String(w[1]), periksa_(user, w[0], String(w[1]), w[2])]).forEach(w => tulis_(w[0], w[1], w[2]));
    if (bulanBKU && user.hak.includes('bku')) {
      const ada = daftar.filter(w => w[0] === 'bku').map(w => w[1]);
      const sh = sheet_('bku');
      const v = sh.getDataRange().getValues();
      for (let i = v.length - 1; i > 0; i--) {
        if (bulanBKU.includes(+String(v[i][0]).split('-')[1]) && !ada.includes(String(v[i][0]))) {
          sh.deleteRow(i + 1);
        }
      }
    }
    return true;
  });
}
