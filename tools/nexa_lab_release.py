"""Generate the Lab update pointer from the signed APK, not from build filenames."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess


ROOT = Path(__file__).resolve().parents[1]
APK_ID = 'com.nexa.app.lab'
BRANCH = 'lab-todo-gold34'


def release_manifest(badging, verification, apk, commit, pin):
    identity = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging, re.M)
    if not identity or identity[1] != APK_ID:
        raise ValueError('Lab package ID mismatch')
    code, name = int(identity[2]), identity[3]
    revision = re.fullmatch(r'1\.0\.34-lab\.([1-9]\d*)', name)
    if not revision or not 3 <= int(revision[1]) <= 999 or code != 103400 + int(revision[1]):
        raise ValueError('Lab version name and code do not agree')
    certs = re.findall(r'^Signer #\d+ certificate SHA-256 digest: ([0-9a-f]{64})\s*$', verification, re.M)
    if certs != [pin] or not re.fullmatch(r'[0-9a-f]{64}', pin):
        raise ValueError('Lab certificate does not match the pinned signer')
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('Expected the exact Git commit SHA')
    size = apk.stat().st_size
    if not 0 < size <= 160 * 1024 * 1024:
        raise ValueError('Lab update exceeds the Android updater size limit')
    with apk.open('rb') as file:
        digest = hashlib.file_digest(file, 'sha256').hexdigest()
    return {
        'packageName': APK_ID, 'channel': 'lab-todo', 'sourceBranch': BRANCH,
        'sourceCommit': commit, 'versionCode': code, 'versionName': name,
        'certificateSha256': pin, 'sha256': digest, 'sizeBytes': size,
        'apkUrl': f'https://github.com/C666249/Nexa/releases/download/nexa-lab-todo-{code}/Nexa-Lab-{code}.apk',
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--apk', type=Path, required=True)
    parser.add_argument('--commit', required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--aapt', required=True)
    parser.add_argument('--apksigner', required=True)
    args = parser.parse_args()
    pin = (ROOT / 'android/app/src/main/res/raw/nexa_lab_signer.txt').read_text(encoding='ascii').strip().lower()
    verification = subprocess.check_output([
        args.apksigner, 'verify', '--min-sdk-version', '26', '--print-certs', str(args.apk),
    ], text=True, encoding='utf-8')
    badging = subprocess.check_output([args.aapt, 'dump', 'badging', str(args.apk)], encoding='utf-8')
    info = release_manifest(badging, verification, args.apk, args.commit, pin)
    args.out.write_text(json.dumps(info, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"Verified {info['packageName']} / {info['versionName']} / {info['certificateSha256']}")


if __name__ == '__main__':
    main()
