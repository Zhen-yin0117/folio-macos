from pathlib import Path
import os, subprocess, shutil, tempfile, zipfile, json

root = Path(__file__).resolve().parents[1]
version = json.loads((root/'package.json').read_text())['version']
base = root/'dist'/f'Folio-{version}-Windows-x64'
with tempfile.TemporaryDirectory() as folder:
    tmp = Path(folder)
    install = tmp/'Folio 安装版'
    subprocess.run([str(base)+'-Setup.exe','/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/DIR='+str(install)],check=True,timeout=120)
    with zipfile.ZipFile(str(base)+'-Portable.zip') as z:
        for item in z.namelist():
            if not item.endswith('/') and z.read(item)!=(install/Path(item).relative_to('Folio')).read_bytes():
                raise ValueError('Installer mismatch: '+item)
    print('Verified portable and installed files',flush=True)
    qa = tmp/'Folio 测试'
    shutil.copytree(install,qa)
    subprocess.run([install/'unins000.exe','/VERYSILENT','/NORESTART'],check=True,timeout=90)
    if (install/'Folio.exe').exists():
        raise ValueError('Uninstall failed')
    app = qa/'resources/app'
    shutil.copy2(root/'scripts/smoke-windows.cjs',app)
    main = app/'desktop.cjs'
    main.write_text("require('./smoke-windows.cjs')\n"+main.read_text(encoding='utf8'),encoding='utf8')
    result = tmp/'result.txt'
    proc=subprocess.run([qa/'Folio.exe','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
                        env=dict(os.environ,FOLIO_RESULT=str(result),APPDATA=str(tmp)),timeout=180)
    report=result.read_text(encoding='utf8') if result.exists() else 'No result'
    print(report)
    if proc.returncode or not report.startswith('PASS:'):
        raise RuntimeError('Windows test failed')
