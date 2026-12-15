# Cuts the castle floor / roof art into left tower, middle, right tower.
from PIL import Image, ImageDraw, ImageChops
import os
L='assets/castle/layers/';O='assets/castle/blocks/';os.makedirs(O,exist_ok=True)
o=lambda n:Image.open(L+n+'.webp').convert('RGBA')
def cut(im,poly):
    m=Image.new('L',(im.width*4,im.height*4),0);ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in poly],fill=255);m=m.resize(im.size,Image.LANCZOS)
    r=im.copy();r.putalpha(ImageChops.multiply(m,im.getchannel('A')));return r
def mid(im):
    m=im.copy()
    for x in range(77,91): m.paste(im.crop((181-x,0,182-x,14)),(x,0))
    for x in range(212,226): m.paste(im.crop((423-x,0,424-x,14)),(x,0))
    return m
# crop boxes (art px): must match CASTLE_ART in CastleView.tsx
FB=[(0,0,90,63),(77,0,226,63),(212,0,302,63)];RB=[(0,0,94,126),(92,0,213,126),(209,0,304,126)]
tot=0
for mat,f,r in [('wood','floor_wood','top_roof_wood'),('stone','floor_stone','top_roof'),('iron','floor_iron','top_roof_iron')]:
    F=o(f);R=o(r)
    fs=[cut(F,[(0,0),(89,0),(79,16),(79,63),(0,63)]),cut(mid(F),[(77.5,0),(225.5,0),(225.5,63),(77.5,63)]),cut(F,[(213,0),(302,0),(302,63),(224,63),(224,16)])]
    rs=[cut(R,[(0,0),(92.5,0),(92.5,126),(0,126)]),cut(R,[(103.5,50),(202.5,50),(202.5,117),(212,117),(212,126),(93,126),(93,117),(103.5,117)]),cut(R,[(210,0),(304,0),(304,126),(210,126)])]
    for i,c in enumerate(['left','mid','right']):
        for k,p,b in [('block',fs[i],FB[i]),('roof',rs[i],RB[i])]:
            n=f'{O}{k}_{mat}_{c}.webp';p.crop(b).save(n,lossless=True);tot+=os.path.getsize(n)
print(tot//1024,'KB')
