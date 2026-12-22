# Panduan Push GitHub & Deployment Otomatis ke Cloudflare

Repositori ini telah dilengkapi konfigurasi build produksi untuk **Cloudflare Workers Static Assets** (React + Vite + TypeScript + Tailwind CSS).

## File Konfigurasi yang Disertakan

- `wrangler.toml` — Konfigurasi proyek **`sikap-pol-pp`** menggunakan `[assets]` (`directory = "./dist"`, `not_found_handling = "single-page-application"`).
- `public/_headers` — Header keamanan HTTP dan cache aset statis.
- `.github/workflows/deploy-cloudflare-pages.yml` — Pipeline CI/CD otomatis via GitHub Actions (`wrangler deploy`).
- `backend/Code.gs` — Backend Google Apps Script dengan endpoint `doPost` JSON API untuk koneksi langsung ke Google Sheets.

## Opsi 1: Integrasi Langsung GitHub ↔ Cloudflare Workers & Pages

1. Push proyek ini ke repositori GitHub.
2. Di Cloudflare Dashboard → **Workers & Pages → `sikap-pol-pp` → Settings → Builds & deployments**, pastikan pengaturan berikut:
   - **Production branch**: `main`
   - **Build command**: `npm run build`
   - **Deploy command**: `npx wrangler deploy`
3. (Opsional) Tambahkan Environment Variable:
   - `VITE_GAS_API_URL` = URL Web App Google Apps Script (`https://script.google.com/macros/s/.../exec`)
   - `VITE_APP_YEAR` = `2027`
4. Simpan dan lakukan **Retry deployment** (atau `git push` ke `main`).

> Catatan: Jika proyek Cloudflare dibuat sebagai **Workers** (memakai `npx wrangler deploy`), wajib gunakan blok `[assets]` di `wrangler.toml` (bukan `pages_build_output_dir`). Konfigurasi ini sudah disesuaikan.

## Opsi 2: Deploy Otomatis via GitHub Actions

Tambahkan secrets berikut di **GitHub Repo → Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` (Token dengan izin `Workers Scripts: Edit`)
- `CLOUDFLARE_ACCOUNT_ID` (Account ID dari halaman utama Cloudflare Dashboard)

Dan opsional di tab **Variables**:
- `VITE_GAS_API_URL`

## Menghubungkan Google Sheets (Backend Opsional)

1. Salin isi `backend/Code.gs` ke editor Google Apps Script yang terhubung dengan spreadsheet SIKAP Anda.
2. Klik **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
3. Salin URL `/exec` ke environment variable `VITE_GAS_API_URL` di Cloudflare (atau masukkan langsung lewat tombol pengaturan server di halaman login SIKAP).
4. Jika `VITE_GAS_API_URL` dikosongkan, aplikasi berjalan penuh dalam **Mode Penyimpanan Lokal** di browser menggunakan `localStorage`.
