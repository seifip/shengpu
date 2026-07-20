#!/usr/bin/env python3
"""
Curate a small subset of the AISHELL-3 corpus for Shengpu tone practice.

Downloads metadata and selected audio files from HuggingFace,
converts WAV to MP3, and generates a TypeScript data file.

Requirements: requests, ffmpeg (system)
Usage: python3 scripts/curate-aishell3.py
"""

import os
import re
import subprocess
import json
import sys
from collections import Counter
from pathlib import Path

try:
    import requests
except ImportError:
    print("Installing requests...")
    subprocess.check_call([sys.executable, "-m", "pip", "install", "requests"])
    import requests

BASE_URL = "https://huggingface.co/datasets/AISHELL/AISHELL-3/resolve/main"
PROJECT_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIR = PROJECT_ROOT / "public" / "pinyin" / "sentences"
STAGING_DIR = PROJECT_ROOT / "scripts" / "_aishell3_staging"
TS_OUTPUT = PROJECT_ROOT / "src" / "sentence-data.ts"

SENTENCES_PER_SPEAKER = 75
MIN_CHARS = 3
MAX_CHARS = 12

# Pinyin tone mark conversion
TONE_MARKS = {
    'a': 'āáǎà', 'e': 'ēéěè', 'i': 'īíǐì',
    'o': 'ōóǒò', 'u': 'ūúǔù', 'v': 'ǖǘǚǜ',
}

def numbered_to_marked(syllable: str) -> str:
    """Convert numbered pinyin (e.g., 'zhun1') to tone-marked (e.g., 'zhūn')."""
    if not syllable or not syllable[-1].isdigit():
        return syllable
    tone = int(syllable[-1])
    base = syllable[:-1].lower()
    if tone == 5 or tone == 0:
        return base  # neutral tone, no mark
    # Replace 'v' with 'ü' for display
    base = base.replace('v', 'ü')
    # Find the vowel to mark (standard rules)
    # Rule 1: 'a' or 'e' always gets the mark
    for v in ('a', 'e'):
        if v in base:
            return base.replace(v, TONE_MARKS[v][tone - 1], 1)
    # Rule 2: 'ou' -> mark goes on 'o'
    if 'ou' in base:
        return base.replace('o', TONE_MARKS['o'][tone - 1], 1)
    # Rule 3: otherwise mark the last vowel
    vowels = 'iouüv'
    for i in range(len(base) - 1, -1, -1):
        c = base[i]
        key = 'v' if c == 'ü' else c
        if key in TONE_MARKS:
            return base[:i] + TONE_MARKS[key][tone - 1] + base[i+1:]
    return base


def download_file(path: str, dest: Path) -> Path:
    """Download a file from HuggingFace if not already cached."""
    if dest.exists():
        return dest
    dest.parent.mkdir(parents=True, exist_ok=True)
    url = f"{BASE_URL}/{path}"
    print(f"  Downloading {path}...")
    resp = requests.get(url, timeout=60)
    resp.raise_for_status()
    dest.write_bytes(resp.content)
    return dest


def list_available_wavs(speaker_id: str) -> set[str]:
    """List available WAV files for a speaker using the HuggingFace API."""
    url = f"https://huggingface.co/api/datasets/AISHELL/AISHELL-3/tree/main/train/wav/{speaker_id}"
    print(f"  Listing available files for {speaker_id}...")
    resp = requests.get(url, timeout=30)
    resp.raise_for_status()
    items = resp.json()
    # Each item has a 'path' like 'train/wav/SSB0005/SSB00050001.wav'
    ids = set()
    for item in items:
        name = item.get('path', '').split('/')[-1]
        if name.endswith('.wav'):
            ids.add(name.replace('.wav', ''))
    print(f"  Found {len(ids)} available WAV files for {speaker_id}")
    return ids


def parse_speakers(text: str) -> list[dict]:
    """Parse spk-info.txt into list of speaker dicts."""
    speakers = []
    for line in text.strip().split('\n'):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        parts = line.split('\t')
        if len(parts) < 4:
            parts = line.split()
        if len(parts) >= 4:
            speakers.append({
                'id': parts[0],
                'age': parts[1],
                'gender': parts[2].lower(),
                'accent': parts[3].lower(),
            })
    return speakers


def parse_content(text: str) -> list[dict]:
    """Parse content.txt into list of utterance dicts."""
    utterances = []
    for line in text.strip().split('\n'):
        line = line.strip()
        if not line:
            continue
        parts = line.split('\t', 1)
        if len(parts) < 2:
            continue
        filename = parts[0].replace('.wav', '')
        tokens = parts[1].strip().split()
        # Extract Chinese characters and pinyin
        chars = []
        pinyins = []
        i = 0
        while i < len(tokens):
            token = tokens[i]
            # Check if next token looks like pinyin (ends with digit)
            if i + 1 < len(tokens) and tokens[i + 1][-1].isdigit():
                chars.append(token)
                pinyins.append(tokens[i + 1])
                i += 2
            else:
                # Could be a multi-char word with pinyin like "玩儿 wanr2"
                chars.append(token)
                if token[-1].isdigit():
                    pinyins.append(token)
                i += 1

        chinese = ''.join(chars)
        # Speaker ID is first 7 chars of filename (e.g., SSB0005 from SSB00050001)
        speaker_id = filename[:7]

        utterances.append({
            'id': filename,
            'speaker': speaker_id,
            'chinese': chinese,
            'pinyin_raw': pinyins,
            'char_count': len(chinese),
        })
    return utterances


def tone_variety_score(pinyins: list[str]) -> float:
    """Score how many different tones appear in a sentence."""
    tones = set()
    for p in pinyins:
        if p and p[-1].isdigit():
            tones.add(int(p[-1]))
    return len(tones)


def select_sentences(utterances: list[dict], speaker_id: str, n: int, available_ids: set[str]) -> list[dict]:
    """Select the best n sentences for a given speaker."""
    # Filter to this speaker, within char length range, and available on HuggingFace
    candidates = [
        u for u in utterances
        if u['speaker'] == speaker_id
        and MIN_CHARS <= u['char_count'] <= MAX_CHARS
        and u['id'] in available_ids
    ]

    # Score by tone variety (prefer sentences with all 4+ tones)
    for u in candidates:
        u['tone_score'] = tone_variety_score(u['pinyin_raw'])

    # Sort by tone variety desc, then by length (prefer medium length)
    candidates.sort(key=lambda u: (-u['tone_score'], abs(u['char_count'] - 7)))

    # Deduplicate by Chinese text
    seen = set()
    selected = []
    for u in candidates:
        if u['chinese'] not in seen:
            seen.add(u['chinese'])
            selected.append(u)
        if len(selected) >= n:
            break

    return selected


def convert_wav_to_mp3(wav_path: Path, mp3_path: Path):
    """Convert WAV to MP3 using ffmpeg."""
    mp3_path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            'ffmpeg', '-y', '-i', str(wav_path),
            '-codec:a', 'libmp3lame', '-b:a', '64k', '-ar', '22050',
            str(mp3_path),
        ],
        capture_output=True, check=True,
    )


def generate_display_pinyin(pinyin_raw: list[str]) -> str:
    """Convert list of numbered pinyins to a display string with tone marks."""
    marked = [numbered_to_marked(p) for p in pinyin_raw]
    # Group into words (heuristic: join all, space between)
    return ' '.join(marked)


def generate_typescript(sentences: list[dict]) -> str:
    """Generate the TypeScript data file content."""
    # Split into short phrases (3-5 chars) and common sentences (6-12 chars)
    short = [s for s in sentences if s['char_count'] <= 5]
    common = [s for s in sentences if s['char_count'] > 5]

    def fmt_sentence(s: dict) -> str:
        meaning = s.get('meaning', '')
        return (
            f'    {{ '
            f'id: {json.dumps(s["id"])}, '
            f'chinese: {json.dumps(s["chinese"])}, '
            f'pinyin: {json.dumps(s["display_pinyin"])}, '
            f'meaning: {json.dumps(meaning)}, '
            f'gender: {json.dumps(s["gender"])} '
            f'}}'
        )

    lines = [
        "import type { VoiceGender } from './pinyin-data';",
        "",
        "export interface Sentence {",
        "    id: string;",
        "    chinese: string;",
        "    pinyin: string;",
        "    meaning: string;",
        "    gender: VoiceGender;",
        "}",
        "",
        "export interface SentenceGroup {",
        "    label: string;",
        "    sentences: Sentence[];",
        "}",
        "",
        "export const SENTENCE_GROUPS: SentenceGroup[] = [",
    ]

    if short:
        lines.append("    {")
        lines.append("        label: 'Short phrases',")
        lines.append("        sentences: [")
        for s in short:
            lines.append(f"{fmt_sentence(s)},")
        lines.append("        ],")
        lines.append("    },")

    if common:
        lines.append("    {")
        lines.append("        label: 'Sentences',")
        lines.append("        sentences: [")
        for s in common:
            lines.append(f"{fmt_sentence(s)},")
        lines.append("        ],")
        lines.append("    },")

    lines.append("];")
    lines.append("")

    return '\n'.join(lines)


def main():
    print("=== AISHELL-3 Curation for Shengpu ===\n")

    STAGING_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # Step 1: Download metadata
    print("Step 1: Downloading metadata...")
    spk_path = download_file("spk-info.txt", STAGING_DIR / "spk-info.txt")
    content_path = download_file("train/content.txt", STAGING_DIR / "content.txt")

    speakers = parse_speakers(spk_path.read_text(encoding='utf-8'))
    utterances = parse_content(content_path.read_text(encoding='utf-8'))

    print(f"  Found {len(speakers)} speakers, {len(utterances)} utterances")

    # Step 2: Select speakers
    print("\nStep 2: Selecting speakers (putonghua, age B/C)...")
    # Count utterances per speaker
    utt_counts = Counter(u['speaker'] for u in utterances)

    north_speakers = [
        s for s in speakers
        if s['accent'] == 'north' and s['age'] in ('B', 'C')
    ]

    males = sorted(
        [s for s in north_speakers if s['gender'] == 'male'],
        key=lambda s: -utt_counts.get(s['id'], 0),
    )
    females = sorted(
        [s for s in north_speakers if s['gender'] == 'female'],
        key=lambda s: -utt_counts.get(s['id'], 0),
    )

    if not males:
        print("  WARNING: No male putonghua speakers found, trying all north males...")
        males = sorted(
            [s for s in speakers if s['gender'] == 'male' and s['accent'] == 'north'],
            key=lambda s: -utt_counts.get(s['id'], 0),
        )
    if not females:
        print("  WARNING: No female putonghua speakers found!")
        return

    male_speaker = males[0]
    female_speaker = females[0]
    print(f"  Male:   {male_speaker['id']} ({utt_counts.get(male_speaker['id'], 0)} utterances)")
    print(f"  Female: {female_speaker['id']} ({utt_counts.get(female_speaker['id'], 0)} utterances)")

    # Step 2b: List available WAV files on HuggingFace (only ~100 per speaker)
    print("\nStep 2b: Checking available audio files on HuggingFace...")
    male_available = list_available_wavs(male_speaker['id'])
    female_available = list_available_wavs(female_speaker['id'])

    # Step 3: Select sentences
    print(f"\nStep 3: Selecting up to {SENTENCES_PER_SPEAKER} sentences per speaker...")
    male_sentences = select_sentences(utterances, male_speaker['id'], SENTENCES_PER_SPEAKER, male_available)
    female_sentences = select_sentences(utterances, female_speaker['id'], SENTENCES_PER_SPEAKER, female_available)

    for s in male_sentences:
        s['gender'] = 'male'
    for s in female_sentences:
        s['gender'] = 'female'

    all_sentences = female_sentences + male_sentences
    print(f"  Selected {len(female_sentences)} female + {len(male_sentences)} male = {len(all_sentences)} total")

    # Step 4: Download and convert audio
    print(f"\nStep 4: Downloading and converting {len(all_sentences)} audio files...")
    failed = []
    for i, s in enumerate(all_sentences):
        speaker = s['speaker']
        utt_id = s['id']
        wav_path = STAGING_DIR / "wav" / f"{utt_id}.wav"
        mp3_path = OUTPUT_DIR / f"{utt_id}.mp3"

        if mp3_path.exists():
            if (i + 1) % 20 == 0:
                print(f"  [{i+1}/{len(all_sentences)}] {utt_id} (cached)")
            continue

        try:
            download_file(
                f"train/wav/{speaker}/{utt_id}.wav",
                wav_path,
            )
            convert_wav_to_mp3(wav_path, mp3_path)
            if (i + 1) % 10 == 0:
                print(f"  [{i+1}/{len(all_sentences)}] {utt_id} OK")
        except Exception as e:
            print(f"  [{i+1}/{len(all_sentences)}] {utt_id} FAILED: {e}")
            failed.append(utt_id)

    # Remove failed sentences
    all_sentences = [s for s in all_sentences if s['id'] not in failed]
    print(f"  Converted {len(all_sentences)} files ({len(failed)} failed)")

    # Step 5: Generate display pinyin
    print("\nStep 5: Generating display pinyin...")
    for s in all_sentences:
        s['display_pinyin'] = generate_display_pinyin(s['pinyin_raw'])

    # Step 6: Generate English translations placeholder
    # For now, leave meanings empty - they can be filled in manually or via LLM
    print("\nStep 6: Generating TypeScript data file...")
    for s in all_sentences:
        s['meaning'] = ''  # placeholder

    ts_content = generate_typescript(all_sentences)
    TS_OUTPUT.write_text(ts_content, encoding='utf-8')
    print(f"  Written to {TS_OUTPUT}")

    # Summary
    total_size = sum(f.stat().st_size for f in OUTPUT_DIR.glob("*.mp3"))
    print(f"\n=== Done ===")
    print(f"  {len(all_sentences)} sentences")
    print(f"  {total_size / 1024:.0f} KB total audio")
    print(f"  MP3s in: {OUTPUT_DIR}")
    print(f"  TS data: {TS_OUTPUT}")

    if failed:
        print(f"\n  WARNING: {len(failed)} files failed to download/convert:")
        for f in failed:
            print(f"    - {f}")


if __name__ == '__main__':
    main()
