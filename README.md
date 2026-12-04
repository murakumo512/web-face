# Presensi Wajah — Sistem Presensi & People Counting Biometrik (Web + Android)

Aplikasi web dan Android (Capacitor) untuk **presensi wajah otomatis** dan **people counting** menggunakan **Hybrid AI** (**Server AI Python YuNet + SFace** dengan fallback **Browser face-api.js**) serta database **MongoDB**.

> Panduan versi PDF siap cetak/baca offline tersedia di repo ini: [`PANDUAN_DEPLOY_PROXMOX_DOCKER_NFS.pdf`](./PANDUAN_DEPLOY_PROXMOX_DOCKER_NFS.pdf)

---

## Fitur Utama

- **3 Ruang Database Terpisah (`gereja`, `piloting`, `testing`)**: Data anggota, foto wajah, log presensi, dan laporan tiap ruang terpisah total agar tidak saling mengganggu.
- **Jam Masuk Aktual vs Jadwal Ibadah**: Saat scan wajah live, sistem mencatat **jam masuk aktual real-time** (tanggal, bulan, tahun, jam:menit:detik) sekaligus menyimpan **jadwal & sesi ibadah** (`07:00`, `09:00`, `17:00`, `Gereja Pagi / Sore`).
- **Hybrid AI Cepat**: Deteksi di server Python (`YuNet + SFace`) dengan in-memory candidate caching dan fallback otomatis ke browser lokal.
- **Export Laporan PDF & CSV**: Rekap harian, detail log masuk aktual, dan rekap periode siap arsip.
- **UI Ramah Orang Tua & Aplikasi Android**: Tema Micro-interactions ber-kontras tinggi (WCAG AA), ukuran teks & tombol lega, serta APK Android berbasis Capacitor.

---

## Bingung Pilih Arsitektur di 1 PC Proxmox? Baca Ini Dulu!

Jika kamu punya **1 PC baremetal** yang akan di-install **Proxmox**, ada 3 pilihan setup. Pilih sesuai kebutuhanmu:

| Skenario | Struktur VM di 1 PC Proxmox | Perlu NFS? | Kelebihan | Cocok Untuk |
| :--- | :--- | :---: | :--- | :--- |
| **Opsi 1 (Rekomendasi Utama)** | **1 VM Ubuntu** (Docker + Portainer + Disk Lokal) | **Tidak perlu** | Paling cepat, hemat RAM/CPU, MongoDB paling aman di disk lokal (bebas error NFS lock) | Pemakaian nyata di **1 PC saja** (paling stabil & anti-ribet) |
| **Opsi 2 (1 VM + NFS di VM yang sama)** | **1 VM Ubuntu** (Docker + Portainer + NFS Server di VM yang sama) | Ya (loopback/IP sendiri) | **Bisa jalan**, sekaligus siap kalau nanti ada PC/VM lain yang mau ikut mount NFS dari sini | Belajar NFS di 1 VM, atau persiapan sharing folder ke mesin lain |
| **Opsi 3 (NFS Terpisah — 2 VM atau 2 PC)** | **VM-1: NFS Storage** (`192.168.x.2`) + **VM-2: Docker/Swarm + Portainer** (`192.168.x.10`) | Ya (terpisah) | Data storage terpisah rapi dari VM aplikasi; gampang backup/snapshot disk data; siap multi-node Docker Swarm | Setup lab / produksi terstruktur seperti `CasaOS (NFS)` + `ubuntu-swarm1` |

> **Kesimpulan singkat untuk 1 PC Proxmox:**
> - Kalau cuma 1 VM dan tidak berencana menambah node Docker Swarm lain → **tidak perlu install NFS sama sekali**, langsung pakai **Opsi 1** (`docker-compose.standalone.yml`).
> - Kalau mau tetap pakai NFS di 1 PC Proxmox → **bisa di 1 VM yang sama (Opsi 2)**, atau **pisahkan jadi 2 VM (Opsi 3)** agar VM storage dan VM aplikasi lebih rapi saat di-backup.

---

## Skenario 1 — Setup 1 PC Proxmox → 1 VM (Docker + Portainer, TANPA NFS) *(Direkomendasikan)*

Ini cara paling cepat, stabil, dan hemat resource untuk 1 PC.

### 1. Buat 1 VM di Proxmox
- **OS**: Ubuntu Server 24.04 LTS
- **CPU**: minimal 2–4 core (tipe `host` agar instruksi AVX/ONNX Python AI kencang)
- **RAM**: minimal 4 GB (rekomendasi 6–8 GB)
- **Disk**: minimal 40–60 GB (SSD/NVMe)
- **Network**: Bridge `vmbr0` (beri IP statis, misal `192.168.1.50`)

### 2. Install Docker & Docker Compose di VM Ubuntu
SSH ke VM Ubuntu kamu, lalu jalankan:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y ca-certificates curl git

# Install Docker resmi
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker

# Cek versi Docker & Compose
docker --version
docker compose version
```

### 3. Install Portainer CE di VM yang Sama
```bash
docker volume create portainer_data

docker run -d \
  -p 8000:8000 \
  -p 9443:9443 \
  --name portainer \
  --restart=always \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v portainer_data:/data \
  portainer/portainer-ce:latest
```
Buka Portainer di browser: **`https://<IP-VM>:9443`** → buat akun admin Portainer → pilih environment **`local`**.

### 4. Clone Repository ke Folder Lokal VM
```bash
sudo mkdir -p /opt/presensi-wajah
sudo chown -R $USER:$USER /opt/presensi-wajah
git clone https://github.com/murakumo512/web-face.git /opt/presensi-wajah
```

### 5. Deploy Stack Presensi Wajah

#### Cara A — Lewat Portainer (GUI)
1. Masuk Portainer → **Stacks** → **+ Add stack**.
2. Isi **Name**: `presensi-wajah`.
3. Pilih **Web editor**, lalu paste isi [`docker-compose.standalone.yml`](./docker-compose.standalone.yml) dan **ubah baris volumes `./:/app` menjadi `/opt/presensi-wajah:/app`** pada `presensi_app` dan `presensi_ai`:
   ```yaml
   volumes:
     - /opt/presensi-wajah:/app
   ```
4. Klik **Deploy the stack**.

#### Cara B — Tanpa Portainer (Docker Compose CLI)
```bash
cd /opt/presensi-wajah
docker compose -f docker-compose.standalone.yml up -d
docker compose -f docker-compose.standalone.yml ps
```

### 6. Akses & Update Rutin (Skenario 1)
- **Web App**: `http://<IP-VM>:8090`
- **Mongo Express (GUI DB)**: `http://<IP-VM>:8091` (`riel` / `presensipass123`)
- **Update kode terbaru**:
  ```bash
  cd /opt/presensi-wajah
  git pull origin main
  docker compose -f docker-compose.standalone.yml restart presensi_app
  ```

---

## Skenario 2 — 1 PC Proxmox → 1 VM yang Sama (Portainer + NFS Server Langsung di 1 VM)

Kalau kamu tetap ingin memasang **NFS Server + Docker + Portainer di 1 VM yang sama**, ikuti langkah ini:

### 1. Install Docker, Portainer, dan NFS Server di VM yang Sama
Lakukan langkah 1–3 dari **Skenario 1** di atas, lalu tambahkan NFS Server & NFS Client:

```bash
sudo apt install -y nfs-kernel-server nfs-common

# Siapkan folder app & mongodb yang akan di-share lewat NFS
sudo mkdir -p /srv/presensi-wajah/app /srv/presensi-wajah/mongodb
sudo chown -R $USER:$USER /srv/presensi-wajah

# Clone repo ke folder NFS app
git clone https://github.com/murakumo512/web-face.git /srv/presensi-wajah/app
```

### 2. Konfigurasi `/etc/exports`
```bash
sudo tee -a /etc/exports <<'EOF'
/srv/presensi-wajah/app     127.0.0.1(rw,sync,no_subtree_check,no_root_squash) 192.168.0.0/16(rw,sync,no_subtree_check,no_root_squash)
/srv/presensi-wajah/mongodb 127.0.0.1(rw,sync,no_subtree_check,no_root_squash) 192.168.0.0/16(rw,sync,no_subtree_check,no_root_squash)
EOF

sudo exportfs -rav
sudo systemctl enable --now nfs-kernel-server

# Pastikan export terbaca
showmount -e 127.0.0.1
```

### 3. Deploy di Portainer (Menggunakan Volume NFS ke IP VM / `127.0.0.1`)
1. Di Portainer → **Stacks** → **+ Add stack** → Name: `presensi-wajah`.
2. Gunakan isi `docker-compose.standalone.yml`, lalu ubah bagian `volumes:` di bawah menjadi NFS volume yang mengarah ke `addr=127.0.0.1` (atau IP LAN VM tersebut):
   ```yaml
   volumes:
     presensi_app_nfs:
       driver: local
       driver_opts:
         type: "nfs"
         o: "addr=127.0.0.1,nfsvers=4,rw,tcp,hard,timeo=600,retrans=2"
         device: ":/srv/presensi-wajah/app"

     presensi_mongo_nfs:
       driver: local
       driver_opts:
         type: "nfs"
         o: "addr=127.0.0.1,nfsvers=4,rw,tcp,hard,nolock,timeo=600,retrans=2"
         device: ":/srv/presensi-wajah/mongodb"
   ```
3. Ubah volume pada `presensi_app` & `presensi_ai` menjadi `presensi_app_nfs:/app`, dan pada `presensi_mongodb` menjadi `presensi_mongo_nfs:/data/db`.
4. Klik **Deploy the stack**.

> **Catatan MongoDB di NFS**: Pastikan opsi `nolock` ada di `presensi_mongo_nfs` dan jangan pernah menjalankan lebih dari 1 replica MongoDB pada direktori NFS yang sama.

---

## Skenario 3 — NFS Terpisah + Portainer (2 VM Proxmox atau 2 Server Fisik)

Ini adalah arsitektur yang sama dengan setup produksi **`CasaOS (NFS: 192.168.200.2)` + `ubuntu-swarm1 (Docker Swarm + Portainer: 192.168.100.100)`**.

```text
+-----------------------------------+          NFSv4 (TCP 2049)          +---------------------------------------+
|  VM-1 / Server NFS Storage        | <--------------------------------> |  VM-2 / Node Docker Swarm + Portainer |
|  IP: 192.168.200.2 (misal CasaOS) |                                    |  IP: 192.168.100.100 (ubuntu-swarm1)  |
|  - /home/presensi-wajah/app       |                                    |  - presensi_app     (:8090 -> :8080)  |
|  - /home/presensi-wajah/mongodb   |                                    |  - presensi_ai      (internal :8000)  |
|                                   |                                    |  - presensi_mongodb (internal :27017) |
|                                   |                                    |  - presensi_mongo_gui (:8091 -> :8081)|
+-----------------------------------+                                    +---------------------------------------+
```

### Langkah A — Setup di VM-1 (NFS Storage Server)
1. Install paket NFS Server:
   ```bash
   sudo apt update && sudo apt install -y nfs-kernel-server git
   ```
2. Buat folder aplikasi dan folder data MongoDB:
   ```bash
   sudo mkdir -p /home/presensi-wajah/app /home/presensi-wajah/mongodb
   sudo chown -R $USER:$USER /home/presensi-wajah
   git clone https://github.com/murakumo512/web-face.git /home/presensi-wajah/app
   ```
3. Daftarkan folder di `/etc/exports`:
   ```bash
   sudo tee -a /etc/exports <<'EOF'
   /home/presensi-wajah *(rw,sync,no_subtree_check,no_root_squash)
   EOF
   sudo exportfs -rav
   sudo systemctl enable --now nfs-kernel-server
   ```
4. Pastikan firewall (jika UFW aktif) mengizinkan port NFS `2049` dari IP VM-2:
   ```bash
   sudo ufw allow from 192.168.100.0/24 to any port 2049 proto tcp
   ```

### Langkah B — Setup di VM-2 (Docker / Docker Swarm + Portainer)
1. Install Docker + `nfs-common` (wajib agar Docker bisa mount volume NFS):
   ```bash
   sudo apt update && sudo apt install -y ca-certificates curl nfs-common
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   newgrp docker
   ```
2. Tes koneksi NFS dari VM-2 ke VM-1:
   ```bash
   showmount -e 192.168.200.2
   # Harus muncul: /home/presensi-wajah *
   ```
3. (Jika pakai Docker Swarm seperti `docker-compose.yml`) Inisialisasi Swarm & buat overlay network `proxy-net`:
   ```bash
   docker swarm init --advertise-addr 192.168.100.100
   docker network create --driver overlay --attachable proxy-net
   ```
4. Install Portainer di VM-2:
   ```bash
   docker volume create portainer_data
   docker run -d -p 8000:8000 -p 9443:9443 --name portainer --restart=always \
     -v /var/run/docker.sock:/var/run/docker.sock \
     -v portainer_data:/data \
     portainer/portainer-ce:latest
   ```

### Langkah C — Deploy Stack di Portainer (NFS Terpisah)
1. Login ke Portainer (`https://<IP-VM-2>:9443`) → pilih environment Swarm / Docker → menu **Stacks** → **+ Add stack**.
2. Isi **Name**: `face-recog` (atau `presensi-wajah`).
3. Pilih **Repository** (langsung dari GitHub) atau **Web editor**:
   - **Repository URL**: `https://github.com/murakumo512/web-face`
   - **Reference**: `refs/heads/main`
   - **Compose path**: `docker-compose.yml`
4. **Pastikan 2 hal di `docker-compose.yml` sesuai servermu**:
   - `node.hostname == ubuntu-swarm1` → ganti dengan output `hostname` VM-2 kamu.
   - `addr=192.168.200.2` dan `device: ":/home/presensi-wajah/..."` → ganti sesuai IP & path NFS VM-1 kamu.
5. Klik **Deploy the stack**.
6. Pantau log `presensi_app` hingga muncul `[API] Server running on http://localhost:8080`.

### Langkah D — Cara Update Aplikasi (NFS Terpisah)
1. **Di VM-1 (NFS Server)**: tarik kode terbaru dari GitHub:
   ```bash
   cd /home/presensi-wajah/app
   git pull origin main
   ```
2. **Di VM-2 (Docker/Portainer)**:
   - Jika hanya perubahan frontend (`client/dist` sudah ikut di-pull), cukup refresh browser (`Cmd/Ctrl + Shift + R`).
   - Jika ada perubahan backend (`server/`), restart service `presensi_app` lewat Portainer (**Services → `face-recog_presensi_app` → Update the service / Force update**) atau CLI:
     ```bash
     sudo docker service update --force face-recog_presensi_app
     ```

---

## Penting: HTTPS Wajib untuk Akses Kamera

Browser modern (Chrome, Safari, Edge) **memblokir akses kamera (`getUserMedia`)** jika website dibuka lewat `http://<IP>:8090` (kecuali `http://localhost`).
Solusi paling praktis:
- **Cloudflare Tunnel (`cloudflared`)** → arahkan domain (misal `https://face.domainmu.id`) langsung ke `http://<IP-VM>:8090` (otomatis dapat SSL HTTPS tanpa buka port router), **atau**
- **Nginx Proxy Manager / Caddy / Traefik** di network `proxy-net` dengan sertifikat Let's Encrypt.

---

## Development Lokal & Build Android APK

### Menjalankan Lokal (Development)
```bash
# 1. Install dependencies
npm install
cd client && npm install && cd ..

# 2. Salin konfigurasi environment
cp .env.example .env

# 3. Jalankan dev server (Express API :5001 + Vite React :5173)
npm run dev
```

### Build APK Android (macOS / Linux)
```bash
cd client
JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home npm run apk
```
Hasil APK siap install ada di `client/android/app/build/outputs/apk/debug/app-debug.apk`.

---

## Troubleshooting Singkat

| Gejala | Penyebab | Solusi |
| :--- | :--- | :--- |
| Container `presensi_app` gagal mount NFS | Paket `nfs-common` belum terpasang di node Docker atau `/etc/exports` salah | Install `sudo apt install -y nfs-common`, lalu cek `showmount -e <IP-NFS>` |
| MongoDB crash terus di NFS | File locking NFS bentrok | Pastikan opsi `nolock` ada di volume `presensi_mongo_nfs` dan `replicas: 1`, atau pindahkan data MongoDB ke disk lokal VM |
| Kamera tidak bisa dibuka di browser | Akses masih `http://` bukan `https://` | Pasang Cloudflare Tunnel atau Reverse Proxy HTTPS |
| Push ke GitHub ditolak (`non-fast-forward`) | Ada commit baru di GitHub | Jalankan `git pull --rebase origin main && git push origin main` |
