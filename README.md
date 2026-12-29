# CueMaster 8-Ball PWA

Game biliar **8 & 9-ball** 2.5D ringan berbasis PWA (Android, iPhone Safari, dan browser PC) yang dirancang khusus untuk **GitHub + Vercel**.

## Fitur Utama
- **Dua Game Mode:** **8 BALL** (tuntaskan kelompok dulu, bola 8 menentukan) dan **9 BALL** (bola terendah wajib disentuh duluan, bola 9 penentu). Pilih lewat kartu game di beranda — aturan, rack, AI, dan room online mengikuti pilihanmu.
- **Offline Ready (0 Backend):** Mode *Pass-and-Play* (2 pemain di 1 perangkat) dan **Vs AI Bot** (*Easy / Medium / Hard*).
- **Online Room 1v1:** Buat room -> dapatkan kode 6 karakter & link undangan `?room=KODE` -> teman bergabung dari HP/PC berbeda. Pilihan 8/9 BALL ikut tersimpan di room.
- **Server-Authoritative Physics:** Modul `src/shared/poolPhysics.ts` & `src/shared/rules.ts` dipakai bersama oleh browser dan Vercel Serverless Functions (`api/room/*`).
- **Kustomisasi Visual (tersimpan di perangkat):** 6 pilihan **Karpet** (Hijau Turnamen, Biru Arena, Marun, Ungu Royale, Abu Karbon, Tosca Sultan), 5 pilihan **Meja** (Klasik, Walnut, Mahoni, Eboni, Marmer), dan **43 cue** dengan seni prosedural — murni visual, tanpa stat.
- **Audio Procedural 0 KB:** Web Audio API murni tanpa file MP3 eksternal (termasuk SFX break, ball-in-hand place, giliran berpindah, dan pocket burst).
- **FX 8BP-Style:** Sink bola dengan animasi menukik, partikel serpihan + kilat pocket, ring emas, trail gerakan bola putih, dan kursor tangan saat ball-in-hand.
- **Auto-Generated PWA Icons:** Lengkap dengan `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, dan `apple-touch-icon.png`.

## Deploy ke GitHub & Vercel

### 1. Uji Lokal & Push ke GitHub
```bash
npm install
npm run build
git init
git add .
git commit -m "feat: CueMaster 8-Ball PWA + online room"
git branch -M main
git remote add origin https://github.com/USERNAME/cuemaster-pwa.git
git push -u origin main
```

### 2. Deploy ke Vercel
1. Buka dashboard Vercel -> **Add New Project**.
2. Import repository `cuemaster-pwa`.
3. Vercel otomatis mendeteksi **Vite** -> klik **Deploy**.
4. Mode offline (*Vs AI* & *2 Pemain*) langsung aktif!

### 3. Aktifkan Mode Online Room (Gratis via Upstash Redis)
1. Di proyek Vercel -> buka tab **Storage / Marketplace**.
2. Pilih **Upstash for Redis** -> paket **Free** -> hubungkan ke proyek `cuemaster-pwa`.
   (Mendukung otomatis env var `UPSTASH_REDIS_REST_URL` maupun `KV_REST_API_URL` beserta token-nya.)
3. Lakukan **Redeploy** 1 kali di tab **Deployments**.
4. Buka URL web di dua perangkat berbeda, buat room, lalu bagikan kode/link undangan.

### Uji API di Lokal (Opsional)
Gunakan Vercel CLI (`npx vercel dev`) dengan environment variable Redis lokal di `.env.local`.
