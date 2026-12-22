import type {
  AppStateData,
  DataCollection,
  MasterData,
  TabId,
  UserRole,
} from '../types/sikap';

export const APP_YEAR = Number(import.meta.env.VITE_APP_YEAR || 2027);

export const BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const TRIWULAN = ['I', 'II', 'III', 'IV'];

export const TGL_BATAS = {
  bln: 10, // Input bulanan: tgl 10 bulan berikutnya
  tw: 15, // Triwulan: tgl 15 setelah triwulan berakhir
  ver: 20, // Verifikasi atasan: tgl 20 bulan berikutnya
};

export const SAKIP_KOMPONEN: Array<[string, string, number]> = [
  ['ren', 'Perencanaan kinerja', 30],
  ['ukur', 'Pengukuran kinerja', 30],
  ['lap', 'Pelaporan kinerja', 15],
  ['eval', 'Evaluasi akuntabilitas internal', 25],
];

export const NARASI_FIELDS: Array<[keyof { capaian: string; kendala: string; solusi: string; efisiensi: string }, string]> = [
  ['capaian', 'Analisis capaian dan penyebab keberhasilan/kegagalan'],
  ['kendala', 'Kendala'],
  ['solusi', 'Solusi dan rencana tindak lanjut'],
  ['efisiensi', 'Analisis efisiensi sumber daya'],
];

export const HAK_PERAN: Record<UserRole, DataCollection[]> = {
  admin: ['realisasi', 'verifikasi', 'sakip', 'narasi', 'iku', 'bku', 'bkurule', 'lra'],
  operator: ['realisasi', 'narasi', 'iku'],
  keuangan: ['bku', 'bkurule', 'lra'],
  verifikator: ['verifikasi', 'sakip'],
  pimpinan: [],
};

export const PERLU_HAK: Partial<Record<TabId, DataCollection>> = {
  input: 'realisasi',
  bku: 'bku',
  verif: 'verifikasi',
  sakip: 'sakip',
  lkjip: 'narasi',
};

export const KODE_SUB_KEGIATAN: Record<string, string[]> = {
  '1.01.0001': ['s15', 's26', 's27', 's28'],
  '1.02.0001': ['s16'],
  '1.02.0004': ['s17', 's29', 's30', 's31', 's32', 's33', 's34'],
  '1.05.0002': ['s18', 's35', 's36', 's37'],
  '1.06.0005': ['s19', 's38', 's39'],
  '1.06.0009': ['s20', 's40'],
  '1.07.0006': ['s21', 's41', 's42'],
  '1.08.0002': ['s22'],
  '1.08.0004': ['s23', 's43'],
  '1.09.0001': ['s24', 's44'],
  '1.09.0010': ['s25'],
  '1.01.0012': ['s5'],
  '1.01.0015': ['s8'],
  '1.01.0024': ['s3', 's4'],
  '1.01.0030': ['s7'],
  '1.02.0010': ['s9'],
  '1.03.0004': ['s10'],
  '1.03.0007': ['s11'],
  '1.03.0008': ['s12'],
  '1.01.0006': ['s13'],
  '1.01.0023': ['s14'],
};

export const DEFAULT_BIDANG: Record<string, string> = {
  Tibum: 'Ketertiban Umum dan Ketentraman Masyarakat',
  Binmas: 'Pembinaan Masyarakat',
  Linmas: 'Perlindungan Masyarakat',
  'Penegakan Perda': 'Penegakan Peraturan Daerah',
  Damkar: 'Pemadam Kebakaran dan Penyelamatan',
  Sekretariat: 'Sekretariat',
};

export const DEFAULT_MASTER_DATA: MasterData = {
  P: [
    {
      id: 'p1',
      b: 'Tibum',
      s: 'Meningkatnya ketentraman dan ketertiban umum di Provinsi Sulawesi Tengah',
      i: 'Persentase gangguan trantibum yang diselesaikan',
      t: '92',
      n: 'Program Peningkatan Ketentraman dan Ketertiban Umum',
      pj: 'Kabid Tibumtranmas',
    },
    {
      id: 'p2',
      b: 'Penegakan Perda',
      s: 'Meningkatnya kepatuhan masyarakat terhadap Perda dan Perkada',
      i: 'Persentase Perda dan Perkada yang ditegakkan',
      t: '88',
      n: 'Program Penegakan Perda dan Perkada',
      pj: 'Kabid Penegakan Perda',
    },
    {
      id: 'p3',
      b: 'Damkar',
      s: 'Meningkatnya layanan pencegahan dan penanggulangan kebakaran',
      i: 'Persentase response time penanganan kebakaran sesuai SPM',
      t: '90',
      n: 'Program Pencegahan, Penanggulangan, Penyelamatan Kebakaran',
      pj: 'Kabid Damkar',
    },
    {
      id: 'p4',
      b: 'Sekretariat',
      s: 'Meningkatnya akuntabilitas kinerja dan tata kelola perangkat daerah',
      i: 'Nilai SAKIP perangkat daerah',
      t: '78',
      n: 'Program Penunjang Urusan Pemerintahan Daerah Provinsi',
      pj: 'Sekretaris',
    },
  ],
  K: [
    {
      id: 'k1',
      b: 'Tibum',
      s: 'Terlaksananya deteksi dini dan patroli wilayah',
      i: 'Jumlah laporan deteksi dini dan pengamanan wilayah',
      t: '120',
      n: 'Penanganan Gangguan Ketenteraman dan Ketertiban Umum Lintas Kab/Kota',
      pj: 'Kasi Operasi',
    },
    {
      id: 'k2',
      b: 'Binmas',
      s: 'Meningkatnya peran serta masyarakat menjaga ketertiban',
      i: 'Persentase kegiatan penyuluhan dan pembinaan selesai',
      t: '100',
      n: 'Pemberdayaan dan Pembinaan Masyarakat',
      pj: 'Kasi Binmas',
    },
    {
      id: 'k3',
      b: 'Linmas',
      s: 'Tersedianya satuan perlindungan masyarakat yang terlatih',
      i: 'Jumlah anggota Satlinmas yang ditingkatkan kapasitasnya',
      t: '250',
      n: 'Pemberdayaan Perlindungan Masyarakat dalam Rangka Ketentraman',
      pj: 'Kasi Linmas',
    },
    {
      id: 'k4',
      b: 'Penegakan Perda',
      s: 'Terlaksananya penindakan pelanggaran Perda dan Perkada',
      i: 'Jumlah kasus pelanggaran Perda/Perkada yang ditindaklanjuti',
      t: '48',
      n: 'Penegakan Peraturan Daerah Provinsi dan Peraturan Gubernur',
      pj: 'Kasi Penyidikan',
    },
    {
      id: 'k5',
      b: 'Damkar',
      s: 'Terselenggaranya operasi penyelamatan dan pemadaman',
      i: 'Persentase kejadian kebakaran dan non-kebakaran tertangani',
      t: '95',
      n: 'Pencegahan, Pengendalian, Pemadaman, Penyelamatan',
      pj: 'Kasi Pemadaman',
    },
  ],
  S: [
    { id: 's1', b: 'Tibum', o: 'Operasi patroli trantibum lintas wilayah', i: 'Jumlah operasi patroli dan pengamanan trantibum', n: 'Penanganan Gangguan Trantibum Lintas Daerah Kab/Kota', u: 'Kegiatan', t: 120, a: 1850000000, pj: 'Kasi Operasi' },
    { id: 's2', b: 'Tibum', o: 'Pengamanan objek vital & kantor Gubernur', i: 'Jumlah layanan pengamanan objek vital pemerintah daerah', n: 'Koordinasi Penyelenggaraan Trantibum dan Linmas', u: 'Bulan', t: 12, a: 1420000000, pj: 'Kasi Pengamanan' },
    { id: 's3', b: 'Binmas', o: 'Sosialisasi trantibum & ketertiban masyarakat', i: 'Jumlah dokumen dan kegiatan sosialisasi trantibum', n: 'Pembinaan Penyuluh Trantibum', u: 'Kegiatan', t: 24, a: 480000000, pj: 'Kasi Binmas' },
    { id: 's4', b: 'Binmas', o: 'Tenaga penyuluh lapangan', i: 'Jumlah penyuluh trantibum yang aktif bertugas', n: 'Pembinaan Penyuluh Trantibum', u: 'Orang/Bulan', t: 18, a: 648000000, pj: 'Kasi Binmas' },
    { id: 's5', b: 'Linmas', o: 'Bimbingan teknis Satlinmas', i: 'Jumlah personel Satlinmas mengikuti pelatihan', n: 'Peningkatan Kapasitas SDM Satlinmas', u: 'Orang', t: 250, a: 720000000, pj: 'Kasi Linmas' },
    { id: 's6', b: 'Linmas', o: 'Kesiapsiagaan posko Satlinmas', i: 'Jumlah posko siaga bencana dan trantibum terpantau', n: 'Penyediaan Sarana dan Prasarana Satlinmas', u: 'Posko', t: 13, a: 540000000, pj: 'Kasi Linmas' },
    { id: 's7', b: 'Penegakan Perda', o: 'Operasi yustisi & penertiban Perda', i: 'Jumlah operasi yustisi lintas kabupaten/kota', n: 'Pengawasan atas Kepatuhan Pelaksanaan Perda dan Perkada', u: 'Operasi', t: 36, a: 960000000, pj: 'Kasi Pengawasan' },
    { id: 's8', b: 'Penegakan Perda', o: 'Berita acara penyidikan PPNS', i: 'Jumlah berkas penanganan pelanggaran Perda oleh PPNS', n: 'Penanganan atas Pelanggaran Perda dan Perkada', u: 'Berkas', t: 48, a: 615000000, pj: 'Kasi Penyidikan' },
    { id: 's9', b: 'Damkar', o: 'Layanan pemadaman & rescue 24 jam', i: 'Jumlah kejadian kebakaran dan penyelamatan tertangani', n: 'Pemadaman dan Pengendalian Kebakaran', u: 'Kejadian', t: 96, a: 1680000000, pj: 'Kasi Pemadaman' },
    { id: 's10', b: 'Damkar', o: 'Inspeksi proteksi kebakaran gedung', i: 'Jumlah gedung publik yang dilakukan inspeksi proteksi', n: 'Inspeksi Peralatan Proteksi Kebakaran', u: 'Gedung', t: 60, a: 495000000, pj: 'Kasi Pencegahan' },
    { id: 's15', b: 'Sekretariat', o: 'Dokumen perencanaan & evaluasi SAKIP', i: 'Jumlah dokumen perencanaan, penganggaran, dan evaluasi', n: 'Penyusunan Dokumen Perencanaan Perangkat Daerah', u: 'Dokumen', t: 12, a: 380000000, pj: 'Kasubbag Program' },
    { id: 's16', b: 'Sekretariat', o: 'Gaji dan tunjangan ASN', i: 'Jumlah bulan pembayaran gaji dan tunjangan ASN', n: 'Penyediaan Gaji dan Tunjangan ASN', u: 'Bulan', t: 12, a: 14200000000, pj: 'Kasubbag Keuangan' },
    { id: 's17', b: 'Sekretariat', o: 'Administrasi perkantoran & pemeliharaan', i: 'Jumlah paket pemeliharaan sarana dan administrasi umum', n: 'Administrasi Umum Perangkat Daerah', u: 'Bulan', t: 12, a: 1120000000, pj: 'Kasubbag Umum' },
    { id: 's26', b: 'Sekretariat', o: 'Laporan keuangan dan LKJIP', i: 'Jumlah laporan keuangan semesteran dan tahunan tepat waktu', n: 'Koordinasi dan Penyusunan Laporan Keuangan Akhir Tahun', u: 'Laporan', t: 4, a: 245000000, pj: 'Kasubbag Keuangan' },
  ],
};

export function createEmptyState(): AppStateData {
  return {
    realisasi: {},
    verifikasi: {},
    sakip: {},
    narasi: {},
    iku: {},
    bku: {},
    bkurule: {},
    lra: {},
  };
}
