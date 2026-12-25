from pathlib import Path
import json,shutil,sys,subprocess
pad=Path(__file__).resolve().parent
root=pad.parent
web=pad/'Web'
if web.exists(): shutil.rmtree(web)
web.mkdir()
for folder in ['assets','fonts','vendor','css','icons','js']:
    shutil.copytree(root/folder,web/folder,ignore=shutil.ignore_patterns('.DS_Store','*.epub','*.pdf','*.zip','*.mp4'))
for file in ['index.html','manifest.webmanifest']:
    shutil.copy(root/file,web/file)
for file in ['pad.js','pad.css']:
    shutil.copy(pad/file,web/file)
if '--test' in sys.argv: shutil.copy(pad/'check.js', web)
index=web/'index.html'
index.write_text(index.read_text().replace('</head>','<link rel="stylesheet" href="pad.css"><script src="pad.js"></script></head>'))
assets=web/'assets'
images=sorted((assets/'views').glob('*.jpg'))
(assets/'scenes.json').write_text(json.dumps([i.stem for i in images]))
(assets/'previews').mkdir(exist_ok=True)
for i in images:
    target=assets/'previews'/i.name
    if not target.exists():subprocess.run(['sips','-Z','256',str(i),'--out',str(target)],check=True,stdout=subprocess.DEVNULL)
icon=pad/'Assets.xcassets/AppIcon.appiconset'
icon.mkdir(exist_ok=True,parents=True)
(icon.parent/'Contents.json').write_text('{"info":{"version":1,"author":"xcode"}}')
(icon/'Contents.json').write_text('{"images":[{"filename":"icon.png","idiom":"universal","platform":"ios","size":"1024x1024"}],"info":{"version":1,"author":"xcode"}}')
subprocess.run(['sips','-z','1024','1024',str(root/'icons/icon-512.png'),'--out',str(icon/'icon.png')],check=True)
