from PIL import Image
import os
A=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','art')+'/'
S1=A+'source/players_a.png'; S2=A+'source/players_by_role.png'; S3=A+'source/characters.png'
# 顔の中心（目と鼻のあたり）[x,y]。画像を見て決めた位置
C1=[[(105,105),(310,110),(505,105),(695,105),(885,110),(1080,105),(1250,105),(1440,105)],
    [(100,345),(295,345),(500,345),(680,345),(865,345),(1085,345),(1265,345),(1455,340)],
    [(95,600),(300,600),(490,595),(675,605),(865,595),(1065,600),(1245,600),(1440,600)],
    [(95,850),(300,850),(490,850),(680,850),(870,850),(1055,855),(1260,850),(1445,850)]]
C2=[[(252,145),(415,150),(575,150),(735,150),(895,150),(1080,150),(1265,150),(1465,150)],
    [(262,365),(430,365),(600,365),(760,365),(935,365),(1100,365),(1265,365),(1440,365)],
    [(254,585),(430,590),(585,590),(765,590),(930,590),(1090,590),(1270,590),(1445,590)],
    [(256,835),(410,840),(580,840),(755,830),(915,830),(1095,840),(1275,835),(1460,840)]]
R=88; OUT=96
def sheet(src,C,name,bg=(232,234,238)):
    im=Image.open(src).convert('RGBA'); out=Image.new('RGB',(OUT*8,OUT*4),bg)
    for j,row in enumerate(C):
        for i,(x,y) in enumerate(row):
            c=im.crop((x-R,y-R-8,x+R,y+R-8)); t=Image.new('RGBA',c.size,bg+(255,)); t.alpha_composite(c); out.paste(t.convert('RGB').resize((OUT,OUT),Image.LANCZOS),(i*OUT,j*OUT))
    out.save(name,quality=82); return out
sheet(S1,C1,A+'faces1.jpg'); sheet(S2,C2,A+'faces2.jpg')

from PIL import ImageDraw, ImageFilter
out=Image.new('RGB',(128*8,128))
bands=[(2,238),(246,466),(474,695),(703,939)]; W=330
for n,(src,CH) in enumerate([(S3,[(800,118),(790,352),(880,585),(870,820)]),(A+'source/characters_b.png',[(800,118),(850,352),(880,585),(860,820)])]):
  im=Image.open(src).convert('RGB')
  for i,(x,y) in enumerate(CH):
    y0,y1=bands[i]; c=im.crop((x-W//2,y0,x+W//2,y1)); h=y1-y0
    cv=Image.new('RGB',(W,W),[(205,25,50),(36,150,72),(104,42,196),(24,66,146)][i])
    m=Image.new('L',(W,h),255); d=ImageDraw.Draw(m)
    for k in range(22): d.line((0,k,W,k),fill=int(255*k/22)); d.line((0,h-1-k,W,h-1-k),fill=int(255*k/22))
    cv.paste(c,(0,(W-h)//2),m); out.paste(cv.resize((128,128),Image.LANCZOS),((n*4+i)*128,0))
out.save(A+'chars.jpg',quality=86)
