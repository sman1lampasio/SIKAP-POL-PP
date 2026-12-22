export type UserRole = 'admin' | 'operator' | 'keuangan' | 'verifikator' | 'pimpinan';

export type DataCollection =
  | 'realisasi'
  | 'verifikasi'
  | 'sakip'
  | 'narasi'
  | 'iku'
  | 'bku'
  | 'bkurule'
  | 'lra';

export type TabId =
  | 'pimpinan'
  | 'ringkas'
  | 'input'
  | 'bku'
  | 'waktu'
  | 'verif'
  | 'sakip'
  | 'lkjip';

export interface UserProfile {
  username: string;
  nama: string;
  peran: UserRole;
  bidang: string;
  hak: DataCollection[];
}

export interface IndikatorItem {
  id: string;
  b: string;
  s: string;
  i: string;
  t: string;
  n: string;
  pj: string;
}

export interface SubKegiatan {
  id: string;
  b: string;
  o: string;
  i: string;
  n: string;
  u: string;
  t: number;
  a: number;
  pj: string;
}

export interface MasterData {
  P: IndikatorItem[];
  K: IndikatorItem[];
  S: SubKegiatan[];
}

export interface RealisasiRecord {
  sid: string;
  bulan: number;
  kinerja: number | null;
  keuangan: number | null;
  bukti: string;
  kendala: string;
  tindak: string;
  at: number;
  at0: number;
}

export interface VerifikasiRecord {
  status: 'disetujui' | 'dikembalikan';
  catatan: string;
  stamp: number;
}

export interface SakipRecord {
  nilai: number | null;
  bukti: string;
}

export interface NarasiRecord {
  capaian: string;
  kendala: string;
  solusi: string;
  efisiensi: string;
}

export interface IkuRecord {
  nilai: number | null;
}

export interface BkuRecord {
  keuangan: number;
  sumber: string;
  at: number;
  n: number;
}

export interface BkuRuleRecord {
  k: string;
  sid: string;
}

export interface LraRecord {
  real: number;
  pagu: number;
  bln: number;
  sumber: string;
  at: number;
}

export interface AppStateData {
  realisasi: Record<string, RealisasiRecord>;
  verifikasi: Record<string, VerifikasiRecord>;
  sakip: Record<string, SakipRecord>;
  narasi: Record<string, NarasiRecord>;
  iku: Record<string, IkuRecord>;
  bku: Record<string, BkuRecord>;
  bkurule: Record<string, BkuRuleRecord>;
  lra: Record<string, LraRecord>;
}

export interface BootstrapPayload {
  user: UserProfile;
  data: AppStateData;
  BN: Record<string, string>;
  D: MasterData;
}

export interface BkuParsedItem {
  tgl: Date;
  m: number;
  ur: string;
  bukti: string;
  kode: string;
  amt: number;
  sid: string;
  how: string;
}

export interface LraParsedRow {
  sid: string;
  real: number;
  pagu: number | null;
  ur: string;
}
