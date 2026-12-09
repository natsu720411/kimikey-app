"""Optional local-only adapter. Requires installed Demucs, FFmpeg, and separately cleared model rights."""
import argparse
import hashlib
import json
import pathlib
import subprocess
import sys

def main():
    p = argparse.ArgumentParser()
    p.add_argument("manifest", type=pathlib.Path)
    p.add_argument("output", type=pathlib.Path)
    p.add_argument("--model-rights-confirmed", action="store_true")
    a = p.parse_args()
    if not a.model_rights_confirmed:
        p.error("Check model and weight terms before use")
    manifest = json.loads(a.manifest.read_text(encoding="utf-8"))
    if not isinstance(manifest, list) or not 1 <= len(manifest) <= 1000:
        p.error("Expected 1–1000 entries")
    a.output.mkdir(parents=True, exist_ok=False)
    root = a.output.resolve()
    results = []
    for i, row in enumerate(manifest):
        try:
            if not isinstance(row, dict):
                raise ValueError("invalid record")
            if not all(row.get(k) is True for k in ("rightsConfirmed", "originalKey", "fullSong")) or not all(isinstance(row.get(k), str) and row[k].strip() for k in ("artist", "title", "sourceId", "rightsBasis", "file")):
                raise ValueError("missing rights or original recording information")
            source = (a.manifest.resolve().parent / row["file"]).resolve(strict=True)
            if not source.is_file() or source.stat().st_size > 200 * 1024 * 1024:
                raise ValueError("invalid local audio file")
            work = root / str(i)
            work.mkdir()
            subprocess.run([sys.executable, "-m", "demucs", "--two-stems", "vocals", "-n", "htdemucs", "-o", str(work), str(source)], check=True, timeout=7200)
            stem = work / "htdemucs" / source.stem / "vocals.wav"
            mono = work / "vocal-review.wav"
            subprocess.run(["ffmpeg", "-nostdin", "-n", "-i", str(stem), "-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", str(mono)], check=True, timeout=300)
            digest = hashlib.sha256(mono.read_bytes()).hexdigest()
            results.append({**row, "file": str(mono.relative_to(root)), "isolatedVocal": False, "reviewedArtifacts": False, "separationModel": "htdemucs", "audioSha256": digest})
        except (ValueError, OSError, subprocess.SubprocessError) as exc:
            print(f"Skipped entry {i}: {exc}", file=sys.stderr)
    (root / "separated-review-manifest.json").write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Prepared {len(results)} stems; review isolation and artifacts before analysis.")

if __name__ == "__main__":
    main()
