import type {
  BootstrapPayload,
  DataCollection,
  UserProfile,
} from '../types/sikap';

const STORAGE_URL_KEY = 'sikap-gas-url';
const STORAGE_SESSION_KEY = 'sikap-session';

export interface StoredSession {
  token: string;
  user: UserProfile;
}

export const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycbwv_IKXxPYl15SPEY1LYL_bzTq811zDcWO8hQ8rXjRxMuClfw44IDZepOyq994eIFibuw/exec';

export function getGasUrl(): string {
  try {
    const saved = localStorage.getItem(STORAGE_URL_KEY);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore storage errors
  }
  return String(import.meta.env.VITE_GAS_API_URL || DEFAULT_GAS_URL).trim();
}

export function setGasUrl(url: string): void {
  try {
    const clean = url.trim();
    if (clean) localStorage.setItem(STORAGE_URL_KEY, clean);
    else localStorage.removeItem(STORAGE_URL_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession & { mode?: string };
    // Abaikan sesi lama dari mode lokal yang sudah dihapus.
    if (!parsed?.token || parsed.mode === 'local' || parsed.token.startsWith('local-')) {
      localStorage.removeItem(STORAGE_SESSION_KEY);
      return null;
    }
    return { token: parsed.token, user: parsed.user };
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

function requireGasUrl(): string {
  const url = getGasUrl();
  if (!url) {
    throw new Error('URL Google Apps Script Web App belum diatur.');
  }
  return url;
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
}): Promise<StoredSession> {
  const url = requireGasUrl();
  const token = await callGas<string>(url, {
    action: 'masuk',
    username: params.username.trim().toLowerCase(),
    password: params.password,
  });
  const boot = await callGas<BootstrapPayload>(url, { action: 'ambil', token });
  const session: StoredSession = { token, user: boot.user };
  saveSession(session);
  return session;
}

export async function fetchBootstrapApi(session: StoredSession): Promise<BootstrapPayload> {
  return callGas<BootstrapPayload>(requireGasUrl(), {
    action: 'ambil',
    token: session.token,
  });
}

export async function saveRecordApi(
  session: StoredSession,
  col: DataCollection,
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  return callGas<Record<string, unknown>>(requireGasUrl(), {
    action: 'simpan',
    token: session.token,
    col,
    id,
    data,
  });
}

export async function saveBatchApi(
  session: StoredSession,
  daftar: Array<[DataCollection, string, Record<string, unknown>]>,
  bulanBKU: number[] | null
): Promise<boolean> {
  return callGas<boolean>(requireGasUrl(), {
    action: 'simpanBanyak',
    token: session.token,
    daftar,
    bulanBKU,
  });
}
