"""
Detecta automáticamente los segmentos de Intro (opening) y Outro (créditos)
comparando la huella espectral normalizada (zero-mean) de audio entre los
episodios de cada temporada, y los guarda en MediaSegments de Jellyfin y
en frontend/public/segments.json.

Uso:
  python local-server/detect-intros.py --media "D:/peliculas/shows" --db "local-server/appdata/config/data/jellyfin.db" --out "frontend/public/segments.json"
"""

import argparse
import json
import sqlite3
import subprocess
import uuid
from pathlib import Path
import numpy as np

TICKS_PER_SEC = 10_000_000
SR = 8000          # 8 kHz mono (hasta 4 kHz) para distinguir música de diálogo
HOP = 2000         # 0.25 s por frame (4 frames/seg)
FPS = SR // HOP    # 4.0 frames/seg
N_BANDS = 16
VIDEO_EXT = {'.mp4', '.mkv', '.webm', '.mov', '.avi'}


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', str(path)],
        text=True,
    ).strip()
    return float(out)


def audio_fingerprint(path: Path, start_sec: float, dur_sec: float) -> np.ndarray:
    """Devuelve matriz (T, 16) de huella espectral centrada (zero-mean) por frame de 0.25s.
    Audio no relacionado tiene similitud ~0.0; una canción idéntica tiene ~0.65-0.95.
    """
    cmd = [
        'ffmpeg', '-v', 'error',
        '-ss', f'{max(0.0, start_sec):.2f}',
        '-t', f'{dur_sec:.2f}',
        '-i', str(path),
        '-map', '0:a:0',
        '-ac', '1', '-ar', str(SR),
        '-f', 'f32le', '-',
    ]
    raw = subprocess.check_output(cmd)
    sig = np.frombuffer(raw, dtype=np.float32)
    n_frames = len(sig) // HOP
    if n_frames < 40:
        return np.zeros((0, N_BANDS), dtype=np.float32)
    frames = sig[: n_frames * HOP].reshape(n_frames, HOP)
    spec = np.abs(np.fft.rfft(frames * np.hanning(HOP), axis=1))
    # 16 bandas logarítmicas entre ~80 Hz y 3600 Hz
    edges = np.geomspace(8, spec.shape[1] - 1, N_BANDS + 1).astype(int)
    bands = np.stack([spec[:, edges[i]: max(edges[i] + 1, edges[i + 1])].mean(axis=1) for i in range(N_BANDS)], axis=1)
    bands = np.log1p(bands * 25.0)
    # Marca silencios reales para que dos silencios nunca coincidan como "intro"
    energy = bands.mean(axis=1)
    silent = energy < 0.15
    # Centra cada banda en el tiempo (zero-mean, unit-std) -> elimina falsos positivos de diálogo
    bands = (bands - bands.mean(axis=0, keepdims=True)) / (bands.std(axis=0, keepdims=True) + 1e-5)
    norms = np.linalg.norm(bands, axis=1, keepdims=True) + 1e-6
    fp = (bands / norms).astype(np.float32)
    fp[silent] = 0.0
    return fp


def find_shared_segment(fp_a: np.ndarray, fp_b: np.ndarray, min_sec: float = 20.0, max_sec: float = 140.0, thresh: float = 0.42):
    """Encuentra el segmento musical compartido más largo entre dos huellas zero-mean."""
    if len(fp_a) < 40 or len(fp_b) < 40:
        return None
    sim = fp_a @ fp_b.T
    Ta, Tb = sim.shape
    min_frames = int(min_sec * FPS)
    best_len = 0
    best_score = 0.0
    best_span = None  # (start_a, end_a, start_b, end_b)

    win = FPS * 3  # suavizado de 3s
    kernel = np.ones(win, dtype=np.float32) / win

    for d in range(-(Ta - min_frames), Tb - min_frames):
        diag = np.diagonal(sim, offset=d)
        if len(diag) < min_frames:
            continue
        smooth = np.convolve(diag, kernel, mode='same')
        mask = smooth >= thresh
        if not mask.any():
            continue
        run_start = None
        gap = 0
        for k, val in enumerate(mask):
            if val:
                if run_start is None:
                    run_start = k
                gap = 0
            elif run_start is not None:
                gap += 1
                if gap > FPS * 2:
                    run_end = k - gap
                    length = run_end - run_start
                    if length >= min_frames:
                        score = float(diag[run_start:run_end].mean())
                        if length > best_len or (length == best_len and score > best_score):
                            best_len = length
                            best_score = score
                            i0 = run_start + (0 if d >= 0 else -d)
                            j0 = run_start + (d if d >= 0 else 0)
                            best_span = (i0, i0 + length, j0, j0 + length)
                    run_start = None
                    gap = 0
        if run_start is not None:
            run_end = len(mask) - gap
            length = run_end - run_start
            if length >= min_frames:
                score = float(diag[run_start:run_end].mean())
                if length > best_len or (length == best_len and score > best_score):
                    best_len = length
                    best_score = score
                    i0 = run_start + (0 if d >= 0 else -d)
                    j0 = run_start + (d if d >= 0 else 0)
                    best_span = (i0, i0 + length, j0, j0 + length)

    if best_span is None:
        return None
    dur = best_len / FPS
    if dur < min_sec or dur > max_sec:
        return None
    return (best_span[0] / FPS, best_span[1] / FPS, best_span[2] / FPS, best_span[3] / FPS, best_score)


def match_against_best_ref(ep_files: list[Path], fps: dict[Path, np.ndarray], offsets: dict[Path, float], min_sec: float, max_sec: float, thresh: float):
    """Prueba E02, E03 y E04 como referencia y se queda con el consenso más fuerte."""
    candidate_refs = [ep_files[i] for i in [1, 2, 3, 0] if i < len(ep_files)]
    best_matches: dict[Path, tuple[float, float]] = {}

    for ref in candidate_refs:
        cur: dict[Path, tuple[float, float]] = {}
        ref_spans = []
        for p in ep_files:
            if p == ref:
                continue
            res = find_shared_segment(fps[p], fps[ref], min_sec=min_sec, max_sec=max_sec, thresh=thresh)
            if res:
                s_a, e_a, s_b, e_b, score = res
                if score >= thresh:
                    cur[p] = (round(offsets[p] + s_a, 1), round(offsets[p] + e_a, 1))
                    ref_spans.append((offsets[ref] + s_b, offsets[ref] + e_b))
        if ref_spans:
            cur[ref] = (
                round(float(np.median([x[0] for x in ref_spans])), 1),
                round(float(np.median([x[1] for x in ref_spans])), 1),
            )
        if len(cur) > len(best_matches):
            best_matches = cur
        if len(best_matches) >= len(ep_files) - 1:
            break

    # Requiere al menos 3 episodios coincidentes (o 2 si la temporada solo tiene 2) para evitar falsos positivos
    min_eps = 2 if len(ep_files) <= 2 else 3
    if len(best_matches) < min_eps:
        return {}
    return best_matches


def analyze_season(ep_files: list[Path]):
    """Devuelve dict {path: {'Intro': (s, e), 'Outro': (s, e)}}."""
    if len(ep_files) < 2:
        return {}
    durations = {p: probe_duration(p) for p in ep_files}
    # Ventana de hasta 18 min para series con cold-open largo (ej. HBO)
    intro_win = 1080.0
    outro_win = 240.0

    intro_fps = {p: audio_fingerprint(p, 0.0, min(intro_win, durations[p] * 0.45)) for p in ep_files}
    intro_offsets = {p: 0.0 for p in ep_files}

    outro_offsets = {p: max(0.0, durations[p] - outro_win) for p in ep_files}
    outro_fps = {p: audio_fingerprint(p, outro_offsets[p], min(outro_win, durations[p])) for p in ep_files}

    intros = match_against_best_ref(ep_files, intro_fps, intro_offsets, min_sec=22.0, max_sec=140.0, thresh=0.45)
    outros = match_against_best_ref(ep_files, outro_fps, outro_offsets, min_sec=25.0, max_sec=160.0, thresh=0.45)

    results = {p: {} for p in ep_files}
    for p, span in intros.items():
        results[p]['Intro'] = span
    for p, span in outros.items():
        results[p]['Outro'] = span
    return results


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--media', required=True, help='Carpeta shows (ej. D:/peliculas/shows)')
    ap.add_argument('--db', help='Ruta a jellyfin.db para mapear ItemId y guardar MediaSegments')
    ap.add_argument('--out', help='Ruta a segments.json para el frontend (ej. frontend/public/segments.json)')
    args = ap.parse_args()

    shows_dir = Path(args.media)
    all_segments = {}

    for show in sorted(shows_dir.iterdir()):
        if not show.is_dir():
            continue
        for season in sorted(show.iterdir()):
            if not season.is_dir():
                continue
            eps = sorted([f for f in season.iterdir() if f.is_file() and f.suffix.lower() in VIDEO_EXT])
            if len(eps) < 2:
                continue
            print(f'\n=== Analizando {show.name} / {season.name} ({len(eps)} episodios) ===')
            res = analyze_season(eps)
            for p, segs in res.items():
                print(f'  {p.name}: {segs}')
                all_segments[p.name] = segs

    if not args.db:
        return

    conn = sqlite3.connect(args.db)
    cur = conn.cursor()
    TYPE_MAP = {'Outro': 4, 'Intro': 5}
    cur.execute("DELETE FROM MediaSegments WHERE SegmentProviderId = 'HomeCineAudioFP'")
    inserted = 0
    json_out: dict[str, list[dict]] = {}
    for fname, segs in all_segments.items():
        if not segs:
            continue
        row = cur.execute("SELECT Id FROM BaseItems WHERE Path LIKE ?", (f'%/{fname}',)).fetchone()
        if not row:
            continue
        item_id = row[0]
        jf_id = item_id.replace('-', '').lower()
        json_out[jf_id] = [
            {'type': seg_type, 'startSec': s, 'endSec': e}
            for seg_type, (s, e) in segs.items()
        ]
        for seg_type, (s, e) in segs.items():
            cur.execute(
                "INSERT INTO MediaSegments (Id, EndTicks, ItemId, SegmentProviderId, StartTicks, Type) VALUES (?, ?, ?, ?, ?, ?)",
                (str(uuid.uuid4()).upper(), int(e * TICKS_PER_SEC), item_id, 'HomeCineAudioFP', int(s * TICKS_PER_SEC), TYPE_MAP[seg_type]),
            )
            inserted += 1
    conn.commit()
    conn.close()
    print(f'\nGuardados {inserted} segmentos en {args.db}')

    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(json_out, indent=2), encoding='utf-8')
        print(f'Exportados {len(json_out)} episodios con segmentos a {out_path}')


if __name__ == '__main__':
    main()
