# Panduan Push GitHub & Deployment Otomatis ke Cloudflare Pages

Repositori ini telah dilengkapi konfigurasi build produksi untuk **Cloudflare Pages** (React + Vite + TypeScript + Tailwind CSS).

## File Konfigurasi yang Disertakan

- `wrangler.toml` — Konfigurasi proyek Cloudflare Pages (`pages_build_output_dir = "dist"`).
- `public/_redirects` — Routing fallback SPA (`/* /index.html 200`).
- `public/_headers` — Header keamanan HTTP dan cache aset statis.
- `.github/workflows/deploy-cloudflare-pages.yml` — Pipeline CI/CD otomatis via GitHub Actions.
- `backend/Code.gs` — Backend Google Apps Script yang telah ditambah endpoint `doPost` JSON API untuk koneksi langsung ke Google Sheets.

## Opsi 1: Integrasi Langsung GitHub ↔ Cloudflare Pages (Paling Mudah)

1. Push proyek ini ke repositori GitHub menggunakan tombol **GitHub** di chat atau via Git CLI.
2. Buka **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**.
3. Pilih repositori GitHub Anda, lalu isi pengaturan build berikut:
   - **Production branch**: `main`
   - **Framework preset**: `Vite`
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
4. (Opsional) Tambahkan Environment Variable di tab **Settings → Environment variables**:
   - `VITE_GAS_API_URL` = URL Web App Google Apps Script (`https://script.google.com/macros/s/.../exec`)
   - `VITE_APP_YEAR` = `2027`
5. Klik **Save and Deploy**. Setiap kali Anda melakukan `git push` ke branch `main`, Cloudflare Pages akan otomatis membangun dan mempublikasikan versi terbaru.

## Opsi 2: Deploy Otomatis via GitHub Actions

Jika menggunakan workflow `.github/workflows/deploy-cloudflare-pages.yml`, tambahkan secrets berikut di **GitHub Repo → Settings → Secrets and variables → Actions**:

- `CLOUDFLARE_API_TOKEN` (Token dengan izin `Cloudflare Pages: Edit`)
- `CLOUDFLARE_ACCOUNT_ID` (Account ID dari halaman utama Cloudflare Dashboard)

Dan opsional di tab **Variables**:
- `VITE_GAS_API_URL`

## Menghubungkan Google Sheets (Backend Opsional)

1. Salin isi `backend/Code.gs` ke editor Google Apps Script yang terhubung dengan spreadsheet SIKAP Anda.
2. Klik **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
3. Salin URL `/exec` ke environment variable `VITE_GAS_API_URL` di Cloudflare Pages (atau masukkan langsung lewat tombol pengaturan server di halaman login SIKAP).
4. Jika `VITE_GAS_API_URL` dikosongkan, aplikasi berjalan penuh dalam **Mode Penyimpanan Lokal** di browser menggunakan `localStorage`.
