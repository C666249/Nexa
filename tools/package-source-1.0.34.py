"""Create independently buildable channel sources and verify their WebView mirrors."""
from pathlib import Path
import argparse
import hashlib
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
EXCLUDED_DIRS = {'.git', '.gradle', '.idea', 'build', 'dist', 'node_modules', '__pycache__', 'work'}


def files():
    result = {}
    for path in ROOT.rglob('*'):
        relative = path.relative_to(ROOT)
        if not path.is_file() or any(part in EXCLUDED_DIRS for part in relative.parts):
            continue
        if path.name in {'local.properties', 'SHA256SUMS.txt'} or path.suffix.lower() in {'.jks', '.keystore', '.apk', '.zip', '.lck'}:
            continue
        result[relative.as_posix()] = path.read_bytes()
    return result


def channel_files(source, channel):
    result = dict(source)
    suffix = '' if channel == 'Stable' else '-beta.1' if channel == 'Beta' else '-clou.1'
    app_id = 'com.nexa.app' + ('' if channel == 'Stable' else '.' + channel.lower())
    label = 'Nexa' + ('' if channel == 'Stable' else ' β' if channel == 'Beta' else ' Clou')
    name = '1.0.34' + suffix
    build_key = 'android/app/build.gradle.kts'
    build = result[build_key].decode('utf-8')
    build = re.sub(r'applicationId = "[^"]+"', f'applicationId = "{app_id}"', build)
    build = re.sub(r'versionName = "[^"]+"', f'versionName = "{name}"', build)
    build = re.sub(r'Nexa-Stable-1\.0\.34-', f'Nexa-{channel}-{name}-', build)
    result[build_key] = build.encode('utf-8')
    key = 'android/app/src/main/res/values/strings.xml'
    result[key] = result[key].decode('utf-8').replace('>Nexa<', f'>{label}<').replace('添加到 Nexa<', f'添加到 {label}<').encode('utf-8')
    if channel == 'Beta':
        key = 'android/app/src/main/AndroidManifest.xml'
        result[key] = result[key].replace(b'@mipmap/ic_nexa"', b'@mipmap/ic_nexa_beta"')
    result['CHANNEL.txt'] = f'Nexa {channel}\napplicationId: {app_id}\napp name: {label}\nversionName: {name}\nversionCode: 39\n'.encode('utf-8')
    manifest = ''.join(hashlib.sha256(content).hexdigest() + '  ' + key + '\n' for key, content in sorted(result.items()))
    result['SHA256SUMS.txt'] = manifest.encode('utf-8')
    return result


def verify(archive_path, channel):
    with zipfile.ZipFile(archive_path) as archive:
        names = set(archive.namelist())
        assert 'settings.gradle.kts' in names
        for name in sorted(names):
            if name.startswith('ui/'):
                mirror = 'android/app/src/main/assets/' + name[3:]
                assert mirror in names and archive.read(name) == archive.read(mirror), name
        for line in archive.read('SHA256SUMS.txt').decode('utf-8').splitlines():
            digest, name = line.split('  ', 1)
            assert hashlib.sha256(archive.read(name)).hexdigest() == digest, name
        build = archive.read('android/app/build.gradle.kts').decode('utf-8')
        app_id = 'com.nexa.app' + ('' if channel == 'Stable' else '.' + channel.lower())
        assert f'applicationId = "{app_id}"' in build and 'versionCode = 39' in build
        assert not any(name.endswith(('.apk', '.keystore', '.jks', '/local.properties')) for name in names)
        return len(names)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    source = files()
    checksums = []
    for channel in ['Stable', 'Beta', 'Clou']:
        target = args.output / f'Nexa-1.0.34-{channel}.zip'
        if target.exists():
            raise FileExistsError(target)
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED, compresslevel=7) as archive:
            for key, content in sorted(channel_files(source, channel).items()):
                archive.writestr(key, content)
        count = verify(target, channel)
        digest = hashlib.sha256(target.read_bytes()).hexdigest()
        checksums.append(digest + '  ' + target.name)
        print(f'{target.name}: {count} files; hashes, identity and all WebView mirrors verified')
    (args.output / 'SOURCE_SHA256SUMS.txt').write_text('\n'.join(checksums) + '\n', encoding='utf-8')
