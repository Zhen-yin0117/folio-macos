"""Build on Windows x64. Only the explicitly listed application files are shipped."""
from pathlib import Path
import hashlib, json, shutil, subprocess, sys, zipfile
from PIL import Image

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
dist.mkdir(exist_ok=True)
version = json.loads((root/'package.json').read_text())['version']
name = f'Folio-{version}-Windows-x64'
folder = dist/'Folio'
app = folder/'resources/app'


def download(filename, url, digest):
    target = dist/filename
    if not target.exists():
        subprocess.run(['curl.exe', '-fsSL', '--retry', '3', url, '-o', str(target)+'.part'], check=True)
        Path(str(target)+'.part').replace(target)
    if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
        raise ValueError('Checksum mismatch: '+filename)
    return target


def prepare():
    runtime = download('win.zip', 'https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip',
                       '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3')
    folder.mkdir()
    with zipfile.ZipFile(runtime) as z:
        z.extractall(folder)
    (folder/'resources/default_app.asar').unlink()
    (folder/'electron.exe').rename(folder/'Folio.exe')
    app.mkdir()
    for directory in ['css','js','icons','vendor','fonts','assets']:
        shutil.copytree(root/directory, app/directory,
                        ignore=shutil.ignore_patterns('.DS_Store','views','previews','*.pdf','*.epub','*.zip'))
    for file in ['desktop.cjs','preload.cjs','index.html','package.json','manifest.webmanifest','print.html','print.js']:
        shutil.copy2(root/file, app)
    assets = app/'assets'
    scenes = []
    for photo in sorted((root/'assets/views').glob('*.jpg')):
        for d in ['views','previews']:
            (assets/d).mkdir(exist_ok=True)
        shutil.copy2(photo, assets/'views'/photo.name)
        thumb = root/'assets/previews'/photo.name
        if thumb.exists():
            shutil.copy2(thumb, assets/'previews'/photo.name)
        else:
            with Image.open(photo) as img:
                img.thumbnail((256,256))
                img.convert('RGB').save(assets/'previews'/photo.name, quality=88)
        scenes.append(photo.stem)
    (assets/'scenes.json').write_text(json.dumps(scenes))
    with Image.open(app/'icons/icon-512.png') as icon:
        icon.save(dist/'Folio.ico', sizes=[(n,n) for n in (16,24,32,48,64,128,256)])


def package():
    editor = download('rcedit-x64.exe','https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe',
                      '3e7801db1a5edbec91b49a24a094aad776cb4515488ea5a4ca2289c400eade2a')
    cmd = [editor, folder/'Folio.exe', '--set-icon', dist/'Folio.ico',
           '--set-file-version',version,'--set-product-version',version]
    for key, value in dict(ProductName='Folio',FileDescription='Folio',OriginalFilename='Folio.exe',
                           InternalName='Folio',CompanyName='Folio Desktop').items():
        cmd.extend(['--set-version-string',key,value])
    subprocess.run(cmd,check=True)
    shutil.make_archive(str(dist/(name+'-Portable')), 'zip', dist, 'Folio')
    compiler = shutil.which('ISCC') or r'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'
    subprocess.run([compiler,'/Qp','/DVersion='+version,'/DOutput='+name+'-Setup',root/'scripts/windows.iss'],check=True)


if __name__ == '__main__':
    prepare()
    if '--stage-only' not in sys.argv:
        package()
