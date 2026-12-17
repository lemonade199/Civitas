import array
import json
import math
import shutil
import subprocess
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "assets" / "audio"
PUBLIC_AUDIO_DIR = ROOT / "public" / "audio"
SRC_DIR = ROOT / "src"

VOICE = "id-ID-ArdiNeural"
RATE = "-4%"
PITCH = "+0Hz"
FPS = 30
TRANSITION_FRAMES = 18  # 0.6s smooth crossfade/slide overlap between scenes

SCENES = [
    {
        "id": "scene-01",
        "text": (
            "Anda pernah melihat jalan yang berlubang, fasilitas umum yang rusak, "
            "atau permasalahan lingkungan lainnya, tetapi bingung harus melaporkannya ke mana? "
            "Permasalahan seperti ini sering ditemukan di lingkungan masyarakat. "
            "Sayangnya, tidak semua masyarakat mengetahui saluran pengaduan yang tepat. "
            "Akibatnya, berbagai permasalahan terkadang tidak tersampaikan kepada pihak yang berwenang "
            "dan proses penanganannya menjadi kurang efektif."
        ),
        "lead_in_sec": 0.8,
        "tail_sec": 1.0,
    },
    {
        "id": "scene-02",
        "text": (
            "Selain itu, proses penyampaian pengaduan sering kali menghadapi berbagai kendala, "
            "mulai dari sulitnya menentukan instansi yang bertanggung jawab, "
            "kurangnya informasi mengenai perkembangan laporan, "
            "hingga minimnya transparansi dalam proses penanganan. "
            "Hal ini menunjukkan perlunya sebuah sarana yang dapat menghubungkan masyarakat "
            "dengan pihak yang berwenang secara lebih mudah dan terstruktur."
        ),
        "lead_in_sec": 0.6,
        "tail_sec": 1.0,
    },
    {
        "id": "scene-03",
        "text": (
            "Untuk menjawab permasalahan tersebut, kami mengembangkan sebuah platform digital bernama Civitas. "
            "Civitas adalah platform pengaduan masyarakat yang dirancang untuk mempermudah penyampaian laporan "
            "terkait permasalahan dan fasilitas publik di lingkungan sekitar."
        ),
        "lead_in_sec": 0.7,
        "tail_sec": 1.1,
    },
    {
        "id": "scene-04",
        "text": (
            "Tujuan utama pengembangan Civitas adalah menciptakan sistem pengaduan yang lebih mudah diakses, "
            "transparan, dan terorganisir. "
            "Civitas juga bertujuan membantu mengarahkan laporan kepada instansi yang sesuai, "
            "mengidentifikasi tingkat urgensi permasalahan, "
            "serta memberikan kemudahan bagi masyarakat untuk memantau perkembangan laporan mereka. "
            "Dengan demikian, proses pengaduan diharapkan menjadi lebih efektif "
            "dan membantu meningkatkan kualitas pelayanan publik."
        ),
        "lead_in_sec": 0.6,
        "tail_sec": 1.1,
    },
    {
        "id": "scene-05",
        "text": (
            "Kami percaya bahwa setiap permasalahan layak mendapatkan perhatian "
            "dan setiap suara masyarakat memiliki arti. "
            "Karena perubahan lingkungan yang lebih baik dapat dimulai dari keberanian "
            "untuk menyampaikan kepedulian. "
            "Civitas, Suarakan Kepedulian, Wujudkan Perubahan!"
        ),
        "lead_in_sec": 0.8,
        "tail_sec": 3.5,
    },
]


def run(cmd: list[str]) -> str:
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return res.stdout.strip()


def probe_duration(path: Path) -> float:
    out = run([
        "ffprobe",
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(path),
    ])
    return float(out)


def generate_vo() -> dict:
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    timing = {"fps": FPS, "transitionFrames": TRANSITION_FRAMES, "scenes": {}}
    total_frames = 0

    for idx, scene in enumerate(SCENES):
        sid = scene["id"]
        raw_mp3 = AUDIO_DIR / f"vo-{sid}-raw.mp3"
        norm_mp3 = AUDIO_DIR / f"vo-{sid}.mp3"

        if not norm_mp3.exists():
            print(f"Generating VO for {sid}...")
            last_err = None
            for attempt in range(1, 4):
                try:
                    subprocess.run(
                        [
                            "edge-tts",
                            "--voice", VOICE,
                            f"--rate={RATE}",
                            f"--pitch={PITCH}",
                            "--text", scene["text"],
                            "--write-media", str(raw_mp3),
                        ],
                        check=True,
                    )
                    last_err = None
                    break
                except subprocess.CalledProcessError as exc:
                    last_err = exc
                    print(f"  Attempt {attempt} failed for {sid}, retrying...")
            if last_err is not None:
                raise last_err

            # Normalize VO loudness cleanly to -16 LUFS so all 5 scenes have consistent volume
            subprocess.run(
                [
                    "ffmpeg", "-y", "-i", str(raw_mp3),
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=9",
                    "-ar", "44100", "-ac", "2", "-b:a", "192k",
                    str(norm_mp3),
                ],
                capture_output=True,
                check=True,
            )
            raw_mp3.unlink(missing_ok=True)
        else:
            print(f"Reusing existing VO for {sid}...")

        vo_sec = probe_duration(norm_mp3)
        lead_frames = round(scene["lead_in_sec"] * FPS)
        vo_frames = math.ceil(vo_sec * FPS)
        tail_frames = round(scene["tail_sec"] * FPS)
        scene_frames = lead_frames + vo_frames + tail_frames

        timing["scenes"][sid] = {
            "voFile": f"audio/vo-{sid}.mp3",
            "voDurationSec": round(vo_sec, 3),
            "voDurationFrames": vo_frames,
            "leadInFrames": lead_frames,
            "tailFrames": tail_frames,
            "durationInFrames": scene_frames,
        }
        total_frames += scene_frames
        if idx > 0:
            total_frames -= TRANSITION_FRAMES

        shutil.copy2(norm_mp3, PUBLIC_AUDIO_DIR / f"vo-{sid}.mp3")
        print(f"  -> {sid}: VO={vo_sec:.2f}s, scene={scene_frames} frames ({scene_frames / FPS:.2f}s)")

    timing["totalFrames"] = total_frames
    timing["totalDurationSec"] = round(total_frames / FPS, 3)
    return timing


def generate_bgm(duration_sec: float) -> None:
    """Synthesize a soft, warm, modern inspirational instrumental track (C - Fmaj7 - Am7 - Gsus4)."""
    sr = 22050
    total_sec = duration_sec + 2.0
    n_samples = int(total_sec * sr)

    chords = [
        [261.63, 329.63, 392.00, 493.88],  # Cmaj7
        [174.61, 261.63, 329.63, 440.00],  # Fmaj7
        [220.00, 261.63, 329.63, 392.00],  # Am7
        [196.00, 261.63, 293.66, 392.00],  # Gsus4
    ]
    bass_notes = [130.81, 87.31, 110.00, 98.00]
    arp_notes = [
        [523.25, 659.25, 783.99, 659.25],
        [440.00, 523.25, 659.25, 523.25],
        [523.25, 659.25, 783.99, 987.77],
        [493.88, 587.33, 783.99, 587.33],
    ]

    bar_sec = 4.0
    step_sec = 0.5
    two_pi = 2.0 * math.pi
    pcm = array.array("h")

    for i in range(n_samples):
        t = i / sr
        bar_idx = int(t / bar_sec) % 4
        bar_phase = (t % bar_sec) / bar_sec
        chord_env = math.sin(math.pi * min(1.0, max(0.0, bar_phase))) ** 0.55

        c_sum = 0.0
        for f in chords[bar_idx]:
            c_sum += 0.24 * math.sin(two_pi * f * t) + 0.05 * math.sin(two_pi * f * 2.0 * t)
        pad_val = c_sum * chord_env

        b_f = bass_notes[bar_idx]
        bass_val = 0.26 * math.sin(two_pi * b_f * t) * math.exp(-1.4 * bar_phase)

        step_idx = int(t / step_sec) % 4
        step_phase = (t % step_sec) / step_sec
        arp_env = math.exp(-6.5 * step_phase) * min(1.0, step_phase * 40.0)
        a_f = arp_notes[bar_idx][step_idx]
        arp_val = 0.13 * (math.sin(two_pi * a_f * t) + 0.18 * math.sin(two_pi * a_f * 2.0 * t)) * arp_env

        mix = 0.50 * pad_val + 0.34 * bass_val + 0.32 * arp_val
        sample = max(-32767, min(32767, int(mix * 16000)))
        pcm.append(sample)

    raw_wav = AUDIO_DIR / "bgm-raw.wav"
    final_wav = AUDIO_DIR / "bgm-inspirational.wav"
    with wave.open(str(raw_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())

    fade_out_start = max(1.0, duration_sec - 2.5)
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(raw_wav),
            "-t", f"{duration_sec:.2f}",
            "-ar", "44100", "-ac", "2",
            "-af", (
                f"lowpass=f=3200,aecho=0.8:0.7:45|75:0.18|0.12,"
                f"afade=t=in:st=0:d=1.8,afade=t=out:st={fade_out_start:.2f}:d=2.5,"
                f"loudnorm=I=-28:TP=-3:LRA=8"
            ),
            str(final_wav),
        ],
        capture_output=True,
        check=True,
    )
    raw_wav.unlink(missing_ok=True)
    shutil.copy2(final_wav, PUBLIC_AUDIO_DIR / "bgm-inspirational.wav")
    print(f"Generated BGM: {final_wav} ({duration_sec:.2f}s)")


def write_timing_files(timing: dict) -> None:
    timing_json = AUDIO_DIR / "timing.json"
    timing_json.write_text(json.dumps(timing, indent=2), encoding="utf-8")

    SRC_DIR.mkdir(parents=True, exist_ok=True)
    ts_content = (
        "// Auto-generated by tools/generate_audio.py\n"
        "export const TIMING = " + json.dumps(timing, indent=2) + " as const;\n"
    )
    (SRC_DIR / "timing.ts").write_text(ts_content, encoding="utf-8")
    print(f"Wrote {timing_json} and src/timing.ts")


if __name__ == "__main__":
    timing = generate_vo()
    print(f"Total video duration: {timing['totalDurationSec']:.2f}s ({timing['totalFrames']} frames)")
    generate_bgm(timing["totalDurationSec"] + 1.0)
    write_timing_files(timing)
