import struct
def block(t,b):return t.encode()+struct.pack('>I',8+len(b))+b
open('folio.icns','wb').write(block('icns',b''.join(block('ic'+n,open('folio.iconset/icon_%sx%s.png'%(s,s),'rb').read()) for n,s in zip(['p4','p5','07','08','09'],[16,32,128,256,512]))))
