"""Reuse only the background JPEGs from the previously published Mac release."""
from pathlib import Path
import hashlib, zipfile, sys, re

archive = Path(sys.argv[1])
if hashlib.sha256(archive.read_bytes()).hexdigest() != '6098eb6f8931e15d538abc9044b4ebf9fd5146ff5162387c6aa234d6546207d2':
    raise ValueError('Unexpected Mac archive')
assets = Path(__file__).resolve().parents[1]/'assets'
with zipfile.ZipFile(archive) as z:
    for kind in ['views','previews']:
        dest = assets/kind
        dest.mkdir()
        for entry in z.namelist():
            if re.fullmatch(r'Folio.app/Contents/Resources/app/assets/'+kind+r'/[A-Za-z0-9_]+\.jpg',entry):
                (dest/Path(entry).name).write_bytes(z.read(entry))
        if len(list(dest.glob('*.jpg'))) != 23:
            raise ValueError('Missing scenes')
