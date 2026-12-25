"""Build the offline Windows/Linux packages from this source checkout."""
import gzip
import hashlib
import io
import json
import pathlib
import re
import shutil
import tarfile
import tempfile
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist'
VERSION = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
OUT.mkdir(exist_ok=True)

source_paths = ['lib', 'bin', 'docs', 'presets', 'scripts', 'client.js',
                'cordis.patch.yml', 'package.json', 'README.md', 'README.zh-CN.md',
                'LICENSE', 'LICENSE-COMMERCIAL.md', 'NOTICE']
buffer = io.BytesIO()
with tarfile.open(fileobj=buffer, mode='w', format=tarfile.USTAR_FORMAT) as tar:
    for relative in source_paths:
        start = ROOT / relative
        for file in sorted(start.rglob('*')) if start.is_dir() else [start]:
            if not file.is_file() or file.name.endswith('.bak') or file.name == 'default-prompt-inject.md' or file.relative_to(ROOT).parts[:2] == ('docs', 'notice'):
                continue
            assert not file.is_symlink()
            data = file.read_bytes()
            info = tarfile.TarInfo('package/' + file.relative_to(ROOT).as_posix())
            info.size = len(data)
            info.mode = 0o755 if file.parent.name == 'bin' else 0o644
            info.mtime = 0
            tar.addfile(info, io.BytesIO(data))
payload = OUT / f'dsh-purge-{VERSION}.tgz'
payload.write_bytes(gzip.compress(buffer.getvalue(), mtime=0))
digest = hashlib.sha256(payload.read_bytes()).hexdigest()
artifacts = [payload]

with tempfile.TemporaryDirectory(prefix='.build-', dir=ROOT) as temporary:
    scratch = pathlib.Path(temporary).resolve()
    assert scratch.is_relative_to(ROOT)
    for platform in ['windows', 'linux']:
        folder = scratch / platform
        shutil.copytree(ROOT / 'installer' / platform, folder)
        (folder / 'payload').mkdir(exist_ok=True)
        shutil.copyfile(payload, folder / 'payload' / 'dsh-purge.tgz')
        for name in ['LICENSE', 'LICENSE-COMMERCIAL.md', 'NOTICE']:
            shutil.copyfile(ROOT / name, folder / name)
        shutil.copyfile(ROOT / 'verification' / '030rc5.json', folder / 'verification.json')
        shutil.copyfile(ROOT / 'CHANGELOG.md', folder / 'RELEASE-NOTES.md')
        (folder / 'SHA256SUMS').write_text(digest + '  payload/dsh-purge.tgz\n', encoding='ascii')
        engine = folder / ('engine.mjs' if platform == 'windows' else 'linux-installer.mjs')
        text = engine.read_text(encoding='utf-8')
        pattern = r"const SHA256 = '[^']+';" if platform == 'windows' else r"const SHA='[^']+';"
        replacement = f"const SHA256 = '{digest}';" if platform == 'windows' else f"const SHA='{digest}';"
        text, count = re.subn(pattern, replacement, text)
        assert count == 1
        engine.write_text(text, encoding='utf-8', newline='\n')
        prefix = f'dsh-purge-{VERSION}-{platform}'
        output = OUT / (prefix + ('.zip' if platform == 'windows' else '.tar.gz'))
        if platform == 'windows':
            with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as archive:
                for file in sorted(folder.rglob('*')):
                    if file.is_file():
                        archive.write(file, prefix + '/' + file.relative_to(folder).as_posix())
            with zipfile.ZipFile(output) as archive:
                assert archive.testzip() is None
                assert prefix + '/Recover.cmd' in archive.namelist()
                assert prefix + '/payload/dsh-purge.tgz' in archive.namelist()
        else:
            with tarfile.open(output, 'w:gz', format=tarfile.USTAR_FORMAT) as archive:
                for file in sorted(folder.rglob('*')):
                    if not file.is_file():
                        continue
                    data = file.read_bytes()
                    info = tarfile.TarInfo(prefix + '/' + file.relative_to(folder).as_posix())
                    info.size = len(data)
                    info.mode = 0o755 if file.suffix == '.sh' else 0o644
                    info.mtime = 0
                    archive.addfile(info, io.BytesIO(data))
            with tarfile.open(output) as archive:
                assert all(item.mode == 0o755 for item in archive.getmembers() if item.name.endswith('.sh'))
        artifacts.append(output)
        print(output.name)

checksums = ''.join(hashlib.sha256(file.read_bytes()).hexdigest() + '  ' + file.name + '\n' for file in artifacts)
(OUT / f'dsh-purge-{VERSION}-SHA256SUMS.txt').write_text(checksums, encoding='ascii')
print('Payload SHA256:', digest)
