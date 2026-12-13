# マップ画像（art/source/map_user.png：航平さん提供）をシミュレーター用の大きさ（700x560）に縮めて src/map_arcade.b64 を作る。
# 暗い色（明るさ45以下）は壁として読まれる。--debug で読み取った点を重ねた確認用の画像も出す
import base64, io, os, sys
from PIL import Image, ImageDraw
d0=os.path.dirname(os.path.abspath(__file__))
im=Image.open(os.path.join(d0,"..","art","source","map_user.png")).convert("RGB").resize((700,560),Image.LANCZOS)
buf=io.BytesIO(); im.save(buf,"PNG")
open(os.path.join(d0,"..","src","map_arcade.b64"),"w").write(base64.b64encode(buf.getvalue()).decode())
im.save(os.path.join(d0,"..","map_arcade.png")); print("ok",len(buf.getvalue()))
