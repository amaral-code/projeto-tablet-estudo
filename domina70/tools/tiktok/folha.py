import sys,glob
from PIL import Image
out,w,*ns=sys.argv[1:];w=int(w);rows=[[Image.open(f).convert('RGB') for f in sorted(glob.glob(f'../../out/tiktok-q/{n}/*.jpg'))] for n in ns]
h=w*16//9;W=Image.new('RGB',(w*max(map(len,rows)),h*len(rows)))
for y,r in enumerate(rows):
  for x,i in enumerate(r): W.paste(i.resize((w,h)),(x*w,y*h))
W.save(out);print(W.size)
