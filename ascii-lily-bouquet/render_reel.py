"""Headless high-quality MP4 renderer for the cloned ASCII Stargazer Lily Bouquet gist.
Streams supersampled 1440x2560 raw RGB frames directly into FFmpeg (Lanczos -> 1080x1920,
BT.709 H.264) with zero temp frame clutter on disk.
"""
from __future__ import annotations

import argparse
import importlib.machinery
import importlib.util
import os
import subprocess
import sys
import time
from pathlib import Path

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")

import pygame

HERE = Path(__file__).resolve().parent
GIST_FILE = HERE / "gistfile1.txt"


def load_gist():
    loader = importlib.machinery.SourceFileLoader("gist_bouquet", str(GIST_FILE))
    spec = importlib.util.spec_from_loader("gist_bouquet", loader)
    mod = importlib.util.module_from_spec(spec)
    sys.modules["gist_bouquet"] = mod
    loader.exec_module(mod)
    return mod


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--probe", action="store_true", help="Render 4 probe frames & benchmark speed")
    ap.add_argument("--probe-dir", type=str, default=str(HERE / "probe"))
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--scale", type=float, default=None, help="Supersample scale (default gist VIDEO_SCALE=4/3)")
    ap.add_argument("--username", type=str, default="@pixel_hubhq")
    ap.add_argument("--out", type=str, default=str(HERE / "ascii-lily-bouquet-demo-reel.mp4"))
    ap.add_argument("--whatsapp", type=str, default=str(HERE / "ascii-lily-bouquet-whatsapp.mp4"))
    args = ap.parse_args()

    mod = load_gist()
    mod.USERNAME = args.username
    scale = args.scale if args.scale is not None else mod.VIDEO_SCALE
    w = round(mod.WIDTH * scale)
    h = round(mod.HEIGHT * scale)
    # Ensure even dimensions
    w -= w % 2
    h -= h % 2

    pygame.init()
    t_init = time.time()
    painter = mod.Painter(w, h)
    print(f"Scene built ({w}x{h}) in {time.time() - t_init:.1f}s | fixed={painter.scene.fixed:,} | total={len(painter.scene.color):,}", flush=True)

    if args.probe:
        pdir = Path(args.probe_dir)
        pdir.mkdir(parents=True, exist_ok=True)
        for idx, sec in enumerate([1.8, 3.8, 6.2, 10.2]):
            t0 = time.time()
            surf = painter.draw(sec)
            dt = (time.time() - t0) * 1000
            out_p = pdir / f"probe_{idx}_{sec:.1f}s.png"
            pygame.image.save(surf, str(out_p))
            print(f"Probe t={sec:.1f}s -> {out_p.name} ({dt:.0f} ms)", flush=True)
        painter.scene.pool.shutdown(wait=False)
        pygame.quit()
        return

    fps = args.fps
    total_sec = mod.INTRO_SECONDS + mod.LOOP_SECONDS
    n_frames = round(total_sec * fps)
    print(f"Rendering {n_frames} frames ({total_sec:.1f}s @ {fps}fps, {w}x{h} -> 1080x1920) -> {args.out}", flush=True)

    ffmpeg_cmd = [
        "ffmpeg", "-y", "-v", "warning",
        "-f", "rawvideo", "-pix_fmt", "rgb24",
        "-s", f"{w}x{h}", "-r", str(fps), "-i", "-",
        "-vf", f"scale=1080:1920:flags=lanczos,scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
        "-fps_mode", "cfr", "-r", str(fps),
        "-c:v", "libx264", "-preset", "slow", "-crf", "15", "-g", str(fps * 2), "-bf", "2",
        "-x264-params", "colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        "-movflags", "+faststart", args.out,
    ]
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None

    t0 = time.time()
    for i in range(n_frames):
        sec = i / fps
        surf = painter.draw(sec)
        raw = pygame.image.tobytes(surf, "RGB")
        proc.stdin.write(raw)
        if (i + 1) % 30 == 0 or i == n_frames - 1:
            el = time.time() - t0
            avg = (el * 1000) / (i + 1)
            eta = ((n_frames - i - 1) * avg) / 1000
            print(f"Frame {i+1}/{n_frames} (t={sec:.2f}s) | elapsed={el:.1f}s | avg={avg:.0f}ms/f | eta={eta:.0f}s", flush=True)

    proc.stdin.close()
    rc = proc.wait()
    painter.scene.pool.shutdown(wait=False)
    pygame.quit()
    if rc != 0:
        raise RuntimeError(f"FFmpeg exited with code {rc}")

    # Encode WhatsApp-ready copy (2-pass, under 16 MB, full BT.709)
    if args.whatsapp:
        passlog = str(Path(args.probe_dir) / "x264pass")
        Path(args.probe_dir).mkdir(parents=True, exist_ok=True)
        print(f"Encoding WhatsApp-ready copy -> {args.whatsapp}", flush=True)
        common = [
            "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-level", "4.1",
            "-pix_fmt", "yuv420p",
            "-vf", "fps=30", "-fps_mode", "cfr", "-r", "30",
            "-b:v", "6400k", "-maxrate", "8500k", "-bufsize", "12800k", "-g", "60", "-bf", "2",
            "-x264-params", "colorprim=bt709:transfer=bt709:colormatrix=bt709:fullrange=off:aq-mode=3",
            "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
            "-passlogfile", passlog, "-an",
        ]
        subprocess.run(["ffmpeg", "-y", "-v", "warning", "-i", args.out, *common, "-pass", "1", "-f", "null", "NUL"], check=True)
        subprocess.run(["ffmpeg", "-y", "-v", "warning", "-i", args.out, *common, "-pass", "2", "-movflags", "+faststart", args.whatsapp], check=True)
        for p in Path(args.probe_dir).glob("x264pass*"):
            p.unlink(missing_ok=True)

    print("ALL DONE!", flush=True)


if __name__ == "__main__":
    main()
