"""Reproducible pixel-local derivatives of the original atlas, no generative redraw.
All face coordinates refer to the original 192x208 frontal frames."""
from pathlib import Path
from PIL import Image, ImageDraw
import hashlib
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'assets/capy-support.webp'
assert hashlib.sha256(SRC.read_bytes()).hexdigest()=='0d235a7f1d5ca26eb076ff50d784b2a42d75a5c5f58774a4356ecfef5c2d0724'
original=Image.open(SRC).convert('RGBA')
INK=(36,23,16,255)
INSIDE=(96,48,34,255)
TONGUE=(184,100,79,255)
def source(row,col):
 return original.crop((col*192,row*208,(col+1)*192,(row+1)*208))
def fill_region(im,box,left,right):
 # Reconstruct the underlying flat fur using same-row source samples.
 # Only the selected feature rectangle changes.
 x0,y0,x1,y1=box
 for y in range(y0,y1):
  a=im.getpixel((left,y));b=im.getpixel((right,y))
  for x in range(x0,x1):
   t=(x-x0)/max(1,x1-x0-1)
   im.putpixel((x,y),tuple(round(u*(1-t)+v*t) for u,v in zip(a,b)))
def eyes(im,row,col,style):
 # Original face remains frontal. These are the two original eye locations.
 if row==0:
  cy=66; centers=(69,122)
 else:
  cy={0:77,1:75,2:76,3:74,4:76}[col];centers=(65,126)
 if style=='sleep':
  return # keep the original closed-eye art as-is
 for cx in centers:
  fill_region(im,(cx-9,cy-5,cx+10,cy+6),cx-11,cx+12)
  d=ImageDraw.Draw(im)
  # Stepped pixel arcs, no anti-aliased vector lines.
  if style=='smile':
   for dx,dy,w,h in [(-6,1,3,4),(-3,-2,3,3),(0,-3,3,3),(3,-2,3,3),(6,1,3,4)]:
    d.rectangle((cx+dx,cy+dy,cx+dx+w-1,cy+dy+h-1),fill=INK)
  elif style=='laugh':
   for dx,dy,w,h in [(-6,0,4,3),(-3,-2,3,3),(0,-3,3,3),(3,-2,3,3),(6,0,3,3)]:
    d.rectangle((cx+dx,cy+dy,cx+dx+w-1,cy+dy+h-1),fill=INK)
def mouth(im,row,col,style):
 if style=='closed':return
 # Keep nose and upper philtrum; replace the original lower fork, never add a second mouth.
 if row==0: cx,stem,end=96,89,104
 else: cx,stem,end=95,102 if col in (0,2,4) else 99,119 if col in (0,2,4) else 116
 fill_region(im,(cx-11,stem,cx+12,end),cx-13,cx+13)
 d=ImageDraw.Draw(im)
 if style=='smile':
  # Smile joins the original nose-to-mouth line.
  d.rectangle((cx-1,stem-1,cx+1,stem+4),fill=INK)
  for dx,dy,w,h in [(-9,2,3,3),(-6,5,3,3),(-3,7,7,3),(4,5,3,3),(7,2,3,3)]:
   d.rectangle((cx+dx,stem+dy,cx+dx+w-1,stem+dy+h-1),fill=INK)
 elif style in ('small','wide','laugh'):
  w,h={'small':(5,6),'wide':(8,10),'laugh':(9,11)}[style]
  top=stem+2
  d.rectangle((cx-1,stem-1,cx+1,top),fill=INK)
  # One attached stepped mouth, constrained to the original muzzle.
  points=[(cx-w+2,top),(cx+w-2,top),(cx+w,top+2),(cx+w,top+h-3),(cx+w-3,top+h),(cx-w+3,top+h),(cx-w,top+h-3),(cx-w,top+2)]
  d.polygon(points,fill=INK)
  d.rectangle((cx-w+3,top+3,cx+w-3,top+h-3),fill=INSIDE)
  if style!='small':d.rectangle((cx-3,top+h-4,cx+3,top+h-2),fill=TONGUE)
def face(r,c,eye,lip):
 a=source(r,c)
 if eye:eyes(a,r,c,eye)
 mouth(a,r,c,lip)
 assert a.getchannel('A').tobytes()==source(r,c).getchannel('A').tobytes()
 return a
seqs={
 'talking':[face(0,c,None,m) for c,m in [(0,'closed'),(0,'small'),(0,'wide'),(0,'small'),(1,'closed'),(1,'small'),(1,'wide'),(0,'closed')]],
 'happy':[face(0,c,'smile',m) for c,m in [(0,'smile'),(1,'smile'),(2,'small'),(4,'smile'),(5,'smile'),(6,'smile')]],
 'laughing':[face(4,c,'laugh',m) for c,m in [(0,'smile'),(1,'laugh'),(2,'laugh'),(3,'wide'),(2,'laugh'),(1,'wide'),(4,'smile'),(0,'smile')]],
 'sleeping':[]
}
# Real breathing sequence: reuse original closed-eye artwork, compress vertically by at most
# two source pixels around the fixed bottom anchor, never redraw face or add limbs.
base=source(0,3)
for shrink in (0,1,2,2,1,0):
 a=Image.new('RGBA',(192,208));b=base.crop((0,0,192,203)).resize((192,203-shrink),Image.Resampling.NEAREST);a.paste(b,(0,shrink));seqs['sleeping'].append(a)
# Second batch uses only frontal source frames. Mouth/eye pixels are replaced in place.
# No symbols are baked into the character; floating symbols belong to the UI.
def expression(col,style,lip='closed',level=1):
 a=source(0,col)
 for cx in (69,122):
  fill_region(a,(cx-10,60,cx+11,76),cx-12,cx+13)
 d=ImageDraw.Draw(a)
 def blocks(cx,pattern,cy=66):
  for dx,dy,w,h in pattern:
   d.rectangle((cx+dx,cy+dy,cx+dx+w-1,cy+dy+h-1),fill=INK)
 smile=[(-6,1,3,4),(-3,-2,3,3),(0,-3,3,3),(3,-2,3,3),(6,1,3,4)]
 closed=[(-6,-1,3,3),(-3,1,3,3),(0,2,4,3),(4,0,3,3)]
 dot=[(-3,-3,6,7)] if level==1 else [(-4,-4,8,9)]
 flat=[(-5,-1,10,4)]
 for i,cx in enumerate((69,122)):
  if style=='surprise':pattern=dot
  elif style=='angry':
   pattern=[(-6,-4,4,3),(-2,-2,4,3),(2,0,5,3)]
   if i:pattern=[(-dx-w+1,dy,w,h) for dx,dy,w,h in pattern]
  elif style=='anxious':
   pattern=[(-6,1,4,3),(-2,-1,4,3),(2,-3,5,3)]
   if i:pattern=[(-dx-w+1,dy,w,h) for dx,dy,w,h in pattern]
  elif style=='confused':pattern=dot if i==level%2 else flat
  elif style=='dizzy':
   pattern=[(-5,-5,3,3),(-2,-2,3,3),(1,1,3,3),(4,4,3,3),(4,-5,3,3),(1,-2,3,3),(-2,1,3,3),(-5,4,3,3)] if level else closed
  elif style in ('love','petted'):pattern=smile if style=='love' and level else closed
  elif style=='wake':pattern=closed if level==0 else (dot if level==2 else flat)
  else:pattern=flat
  blocks(cx,pattern)
 mouth(a,0,col,lip)
 assert a.getchannel('A').tobytes()==source(0,col).getchannel('A').tobytes()
 return a
def stretch_y(a,delta):
 # Foot baseline 203 is fixed; only 1–3 pixels of height variation.
 b=Image.new('RGBA',(192,208))
 b.paste(a.crop((0,0,192,203)).resize((192,203-delta),Image.Resampling.NEAREST),(0,delta))
 return b
seqs.update({
 'waking':[stretch_y(expression(3,'wake','closed',0),2),expression(3,'wake','small',0),expression(0,'wake','wide',0),expression(0,'wake','small',2),expression(1,'wake','closed',1),source(0,0)],
 'surprised':[source(0,0),expression(0,'surprise','small',1),expression(0,'surprise','wide',2),expression(0,'surprise','wide',2),expression(1,'surprise','small',1),source(0,0)],
 'dizzy':[expression(0,'dizzy','small',v) for v in (1,0,1,1,0,1,0,1)],
 'confused':[expression(c,'confused','closed',v) for c,v in ((0,0),(1,0),(2,1),(4,1),(5,0),(6,0))],
 'love':[expression(c,'love',lip,v) for c,lip,v in ((0,'smile',1),(1,'smile',1),(2,'small',0),(4,'smile',1),(5,'smile',1),(6,'smile',0))],
 'petted':[stretch_y(expression(3,'petted','smile',0),n) for n in (0,1,2,2,1,0)],
 'angry':[expression(c,'angry','closed',1) for c in (0,1,2,4,5,6)],
 'anxious':[expression(c,'anxious',lip,1) for c,lip in ((0,'closed'),(1,'small'),(2,'closed'),(4,'small'),(5,'closed'),(6,'closed'))],
})
# Make dizziness visibly alternate original anchored body angle by using a gentle tilt at
# playback time (CSS); the X-shaped eyes themselves remain at the original eye positions.
durations={'talking':130,'happy':220,'laughing':140,'sleeping':520,'waking':210,'surprised':200,'dizzy':160,'confused':250,'love':230,'petted':260,'angry':210,'anxious':240}
atlas=Image.new('RGBA',(1536,len(seqs)*208))
for r,frames in enumerate(seqs.values()):
 for c,a in enumerate(frames):atlas.paste(a,(c*192,r*208))
atlas.save(ROOT/'assets/capy-expressions.webp',lossless=True,method=6)
def sheet(items,name):
 preview=Image.new('RGB',(8*96+104,len(items)*116+22),'#e7ecf2')
 d=ImageDraw.Draw(preview)
 for r,(label,frames) in enumerate(items):
  d.text((6,r*116+40),label,fill='#20364b')
  for c,a in enumerate(frames):
   b=a.resize((96,104),Image.Resampling.NEAREST);preview.paste(b,(104+c*96,r*116),b);d.text((104+c*96+5,r*116+104),str(c),fill='#20364b')
 preview.save(ROOT/'previews'/name)
sheet(list(seqs.items())[:4],'expression-frames.png')
sheet(list(seqs.items())[4:],'expression-frames-v04.png')
for name,frames in seqs.items():
 images=[]
 for i,a in enumerate(frames):
  bg=Image.new('RGBA',(144,156),'#eef3f9');b=a.resize((144,156),Image.Resampling.NEAREST)
  if name=='dizzy':b=b.rotate((0,-3,-5,-2,0,3,5,2)[i],Image.Resampling.NEAREST,center=(72,150))
  bg.alpha_composite(b)
  images.append(bg.convert('RGB'))
 images[0].save(ROOT/('previews/'+name+'.gif'),save_all=True,append_images=images[1:],duration=durations[name],loop=0,disposal=2)
print('Created',sum(map(len,seqs.values())),'frames; source unchanged')
