import json
import math
import shutil
import subprocess
from pathlib import Path

from generate_audio import FPS, TRANSITION_FRAMES, generate_bgm, probe_duration, write_timing_files

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "assets" / "audio"
PUBLIC_AUDIO_DIR = ROOT / "public" / "audio"
SOURCE_WAV = AUDIO_DIR / "source-vo-user.wav"

# Clean complete takes from user's uploaded recording (avoiding duplicate retakes)
SEGMENTS = [
    {"id": "scene-01", "start": 17.20, "end": 40.90, "lead_in_sec": 0.8, "tail_sec": 1.0},
    {"id": "scene-02", "start": 54.95, "end": 76.95, "lead_in_sec": 0.6, "tail_sec": 1.0},
    {"id": "scene-03", "start": 86.55, "end": 95.55, "lead_in_sec": 1.0, "tail_sec": 1.8},
    {"id": "scene-04", "start": 96.20, "end": 117.10, "lead_in_sec": 0.6, "tail_sec": 1.2},
    {"id": "scene-05", "start": 128.05, "end": 143.95, "lead_in_sec": 0.8, "tail_sec": 3.5},
]


def slice_user_vo() -> dict:
    if not SOURCE_WAV.exists():
        raise FileNotFoundError(f"Missing {SOURCE_WAV}")

    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    timing = {"fps": FPS, "transitionFrames": TRANSITION_FRAMES, "scenes": {}}
    total_frames = 0

    for idx, seg in enumerate(SEGMENTS):
        sid = seg["id"]
        out_mp3 = AUDIO_DIR / f"vo-{sid}.mp3"
        dur = seg["end"] - seg["start"]
        fade_out_st = max(0.05, dur - 0.04)

        print(f"Slicing {sid} ({seg['start']:.2f}s -> {seg['end']:.2f}s)...")
        subprocess.run(
            [
                "ffmpeg", "-y",
                "-ss", f"{seg['start']:.3f}",
                "-t", f"{dur:.3f}",
                "-i", str(SOURCE_WAV),
                "-af", (
                    f"highpass=f=70,"
                    f"afade=t=in:st=0:d=0.03,"
                    f"afade=t=out:st={fade_out_st:.3f}:d=0.04,"
                    f"loudnorm=I=-16:TP=-1.5:LRA=9"
                ),
                "-ar", "44100", "-ac", "2", "-b:a", "192k",
                str(out_mp3),
            ],
            capture_output=True,
            check=True,
        )

        vo_sec = probe_duration(out_mp3)
        lead_frames = round(seg["lead_in_sec"] * FPS)
        vo_frames = math.ceil(vo_sec * FPS)
        tail_frames = round(seg["tail_sec"] * FPS)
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

        shutil.copy2(out_mp3, PUBLIC_AUDIO_DIR / f"vo-{sid}.mp3")
        print(f"  -> {sid}: VO={vo_sec:.2f}s, scene={scene_frames} frames ({scene_frames / FPS:.2f}s)")

    timing["totalFrames"] = total_frames
    timing["totalDurationSec"] = round(total_frames / FPS, 3)
    return timing


if __name__ == "__main__":
    timing = slice_user_vo()
    print(f"Total video duration: {timing['totalDurationSec']:.2f}s ({timing['totalFrames']} frames)")
    generate_bgm(timing["totalDurationSec"] + 1.0)
    write_timing_files(timing)
