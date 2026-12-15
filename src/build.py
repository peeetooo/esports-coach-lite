import os
d=os.path.dirname(os.path.abspath(__file__))+'/'
out=os.path.join(d,'..','index.html')
head=open(d+'head.html').read()
FILES=['map.js','agents.js','macros.js','maps.js','app.js','skills.js','human.js','weapons.js','stance.js','brain.js','macromode.js','ui.js','intro.js','match.js','actioncam.js','flip.js','tour.js','cutin.js','dbgview.js','game.js','money.js']
parts=[open(d+f).read() for f in FILES if os.path.exists(d+f)]
js='\n'.join(parts)
js=js.replace('__SHEET__','data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==')
js=js.replace('__MAPIMG_arcade__','data:image/png;base64,'+open(d+'map_arcade.b64').read())
import base64
for k,f in [('__FACES1__','faces1.jpg'),('__FACES2__','faces2.jpg'),('__CHARS__','chars.jpg'),('__TITLEIMG__','title.jpg')]:
    js=js.replace(k,'data:image/jpeg;base64,'+base64.b64encode(open(d+'../art/'+f,'rb').read()).decode())
open(out,'w').write(head+'<script>\n{\n'+js+'\n}\n</script>\n</body>\n</html>\n')
print('built',len(head)+len(js))
# 開発用のスキル配置ツール（ゲームには入れない）
tjs=js+'\n'+open(d+'devtool.js').read()
open(os.path.join(d,'..','tool.html'),'w').write(__import__('re').sub(r'<title>.*?</title>','<title>スキル配置ツール（開発用）</title>',head)+'<script>\n{\n'+tjs+'\n}\n</script>\n</body>\n</html>\n')
print('built tool',len(tjs))
# ストーリーだけを見るページ（ゲームと同じ中身で、開くとストーリーの一覧が出る）
html=open(out).read()
open(os.path.join(d,'..','story.html'),'w').write(html.replace('<script>\n{\n','<script>window.STORY_ONLY=1;</script>\n<script>\n{\n',1).replace('<title>','<title>ストーリー｜',1))
print('built story')
