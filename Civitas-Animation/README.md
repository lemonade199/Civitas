# Civitas-Animation — Video Pengenalan Project Civitas

Video animasi 2D berdurasi ~113,7 detik (1920x1080, 30 FPS, 16:9) untuk memperkenalkan **Project Civitas** beserta permasalahan publik yang diselesaikan, tujuan, solusi, dan pesan utamanya:

> **"Civitas — Suarakan Kepedulian, Wujudkan Perubahan!"**

---

## Struktur Direktori

```
Civitas-Animation/
├── assets/
│   ├── audio/            # Voice-over Indonesia (5 scene) & BGM instrumental orisinal + timing.json
│   ├── backgrounds/      # Latar lingkungan permukiman berlapis (overcast & bright)
│   ├── characters/       # Karakter vektor 2D konsisten (Raka, Petugas, Warga Pendukung)
│   ├── illustrations/    # Properti infrastruktur & komponen alur kerja motion graphics
│   └── logo/             # Salinan logo resmi Civitas
├── public/               # Aset statis yang dimuat Remotion (logo & audio)
├── renders/
│   ├── preview.mp4               # Render pratinjau (960x540, 30 FPS)
│   └── civitas-introduction.mp4  # Render final Full HD (1920x1080, 30 FPS, H.264, AAC)
├── scenes/
│   ├── scene-01/         # Scene 1: Permasalahan di Lingkungan Sekitar
│   ├── scene-02/         # Scene 2: Tantangan Pengaduan Saat Ini
│   ├── scene-03/         # Scene 3: Memperkenalkan Civitas
│   ├── scene-04/         # Scene 4: Tujuan & Solusi Civitas
│   └── scene-05/         # Scene 5: Penutup & Lingkungan Lebih Baik
├── scripts/
│   └── narration.md      # Naskah lengkap voice-over bahasa Indonesia
├── src/                  # Komposisi utama Remotion, tema warna, UI helper, dan timing
├── storyboard/
│   └── storyboard.md     # Storyboard 5 scene & arahan visual
├── tools/
│   └── generate_audio.py # Skrip generator VO (edge-tts) + BGM instrumental + timing.ts
└── README.md
```

---

## Teknologi & Alat Produksi

- **Animasi & Motion Graphics:** [Remotion](https://www.remotion.dev/) (`4.0.242`), React 19, TypeScript, SVG 2D Vector Rigging.
- **Voice-Over (Bahasa Indonesia):** Rekaman suara pengguna (`assets/audio/source-vo-user.wav`) yang dipotong per scene & dinormalisasi ke `-16 LUFS` menggunakan `tools/use_user_audio.py` + FFmpeg (tersedia juga `tools/generate_audio.py` untuk fallback `edge-tts`).
- **Musik Latar (BGM):** Musik instrumental orisinal hasil sintesis Python (`tools/generate_audio.py`) yang diproses dengan FFmpeg low-pass warmth & fade in/out.
- **Encoding & QA:** FFmpeg & FFprobe (H.264 `yuv420p`, AAC, 1920x1080, 30 FPS).

---

## Cara Mereproduksi / Render Ulang Video

Pastikan `node`, `pnpm`, `python`, `ffmpeg`, `ffprobe`, dan `edge-tts` tersedia di PATH.

1. **Instalasi dependensi Node/Remotion:**
   ```bash
   cd Civitas-Animation
   pnpm install --dangerously-allow-all-builds
   ```

2. **(Opsional) Generate ulang audio VO & BGM beserta file timing:**
   ```bash
   python tools/generate_audio.py
   ```

3. **Buka pratinjau interaktif di Remotion Studio:**
   ```bash
   pnpm studio
   ```

4. **Render video pratinjau cepat:**
   ```bash
   pnpm render:preview
   ```

5. **Render video final Full HD (1920x1080, 30 FPS):**
   ```bash
   pnpm render:final
   ```
