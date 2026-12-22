import {
  createEmptyState,
  DEFAULT_BIDANG,
  DEFAULT_MASTER_DATA,
  HAK_PERAN,
} from '../data/defaults';
import type {
  AppStateData,
  BootstrapPayload,
  DataCollection,
  UserProfile,
  UserRole,
} from '../types/sikap';

const STORAGE_STATE_KEY = 'sikap-local-state-v1';
const STORAGE_URL_KEY = 'sikap-gas-url';
const STORAGE_SESSION_KEY = 'sikap-session';

export interface StoredSession {
  token: string;
  user: UserProfile;
  mode: 'gas' | 'local';
}

export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbyNazJevNInbYYiX0R5HwrYAsl-iIX-Ct68Et8BgoQJ9ZvyE11KKtMo780hk4UcFAWs/exec';

export function getGasUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_URL_KEY);
    if (saved !== null) return saved.trim();
  } catch {
    // ignore storage errors
  }
  return String(import.meta.env.VITE_GAS_API_URL || DEFAULT_GAS_URL).trim();
}

export function setGasUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_URL_KEY, url.trim());
  } catch {
    // ignore storage errors
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: StoredSession | null): void {
  try {
    if (session) localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

function loadLocalState(): AppStateData {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppStateData>;
      return { ...createEmptyState(), ...parsed };
    }
  } catch {
    // ignore parse errors
  }
  return createEmptyState();
}

function saveLocalState(state: AppStateData): void {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

async function callGas<T>(url: string, payload: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      'Tidak dapat terhubung ke Google Apps Script. Pastikan kode backend/Code.gs terbaru (dengan fungsi doPost) sudah di-deploy sebagai versi baru dan akses diset ke "Anyone".'
    );
  }
  if (!res.ok) {
    throw new Error(`Gagal menghubungi server Apps Script (HTTP ${res.status}).`);
  }
  const text = await res.text();
  let json: { ok: boolean; data?: T; error?: string };
  try {
    json = JSON.parse(text) as { ok: boolean; data?: T; error?: string };
  } catch {
    if (text.includes('Script function not found: doPost')) {
      throw new Error(
        'Apps Script belum memiliki fungsi doPost. Salin isi file backend/Code.gs ke editor Apps Script, lalu Deploy → Manage deployments → Edit → Version: New version.'
      );
    }
    throw new Error('Respons server Apps Script bukan JSON valid. Periksa versi deployment Web App Anda.');
  }
  if (!json.ok) {
    throw new Error(json.error || 'Terjadi kesalahan pada server.');
  }
  return json.data as T;
}

export async function loginApi(params: {
  username: string;
  password: string;
  localRole?: UserRole;
  localBidang?: string;
}): Promise<StoredSession> {
  const url = getGasUrl();
  if (url) {
    const token = await callGas<string>(url, {
      action: 'masuk',
      username: params.username.trim().toLowerCase(),
      password: params.password,
    });
    const boot = await callGas<BootstrapPayload>(url, { action: 'ambil', token });
    const session: StoredSession = { token, user: boot.user, mode: 'gas' };
    saveSession(session);
    return session;
  }

  // Mode penyimpanan lokal (Cloudflare Pages tanpa Apps Script URL)
  const cleanName = params.username.trim() || 'Admin Lokal';
  const role: UserRole = params.localRole || 'admin';
  const bidang = role === 'admin' || role === 'pimpinan' || role === 'keuangan' || role === 'verifikator'
    ? ''
    : params.localBidang || '';
  const user: UserProfile = {
    username: cleanName.toLowerCase().replace(/\s+/g, '.'),
    nama: cleanName,
    peran: role,
    bidang,
    hak: HAK_PERAN[role],
  };
  const session: StoredSession = { token: 'local-' + Date.now(), user, mode: 'local' };
  saveSession(session);
  return session;
}

export async function fetchBootstrapApi(session: StoredSession): Promise<BootstrapPayload> {
  const url = getGasUrl();
  if (session.mode === 'gas' && url) {
    return callGas<BootstrapPayload>(url, { action: 'ambil', token: session.token });
  }
  return {
    user: session.user,
    data: loadLocalState(),
    BN: DEFAULT_BIDANG,
    D: DEFAULT_MASTER_DATA,
  };
}

export async function saveRecordApi(
  session: StoredSession,
  col: DataCollection,
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const url = getGasUrl();
  if (session.mode === 'gas' && url) {
    return callGas<Record<string, unknown>>(url, {
      action: 'simpan',
      token: session.token,
      col,
      id,
      data,
    });
  }

  const state = loadLocalState();
  const next = { ...data };
  if (col === 'realisasi') {
    const existing = state.realisasi[id];
    const now = Date.now();
    next.sid = id.split('-')[0];
    next.bulan = Number(id.split('-')[1]);
    next.at = now;
    next.at0 = existing ? existing.at0 || existing.at : now;
  }
  if (col === 'verifikasi') {
    const r = state.realisasi[id];
    if (!r || Number(r.at) !== Number(next.stamp)) {
      throw new Error('Data realisasi sudah berubah. Muat ulang dulu.');
    }
  }
  if (col === 'sakip') {
    const val = Number(next.nilai);
    if (isNaN(val) || val < 0 || val > 100) {
      throw new Error('Nilai harus 0 sampai 100.');
    }
  }

  (state[col] as Record<string, unknown>)[id] = next;
  saveLocalState(state);
  return next;
}

export async function saveBatchApi(
  session: StoredSession,
  daftar: Array<[DataCollection, string, Record<string, unknown>]>,
  bulanBKU: number[] | null
): Promise<boolean> {
  const url = getGasUrl();
  if (session.mode === 'gas' && url) {
    return callGas<boolean>(url, {
      action: 'simpanBanyak',
      token: session.token,
      daftar,
      bulanBKU,
    });
  }

  const state = loadLocalState();
  for (const [col, id, data] of daftar) {
    (state[col] as Record<string, unknown>)[id] = data;
  }
  if (bulanBKU && session.user.hak.includes('bku')) {
    const keep = new Set(daftar.filter((w) => w[0] === 'bku').map((w) => w[1]));
    for (const key of Object.keys(state.bku)) {
      const m = Number(key.split('-')[1]);
      if (bulanBKU.includes(m) && !keep.has(key)) {
        delete state.bku[key];
      }
    }
  }
  saveLocalState(state);
  return true;
}
