import json, re, base64, io
from PIL import Image
rows=json.load(open('rows_meta.json'))
H=rows[0]; R=rows[1:]
T=json.load(open('thumbs.json'))
tidx={t['name'].strip():i for i,t in enumerate(T)}
LINKS=[('FB','FB (1)'),('FB','FB (2)'),('Bluesky','Bluesky (1)'),('X','TWITTER (1)'),('X','TWITTER (2)'),('噗浪','PLURK'),('Pixiv','Pixiv'),('IG','IG'),('官方網站','官方網站'),('連結整合','Linktree等連結整合網頁'),('預告','預告'),('品書','品書'),('預購/通販','預購/通販')]
col={h:i for i,h in enumerate(H)}
atlas=Image.new('RGB',(2048,2048),(255,255,255)); CW,CH,COLS=192,128,10
circles=[]; byId={}; matched=0; ai=0
for k,r in enumerate(R):
    g=lambda h: (r[col[h]] if col[h]<len(r) else '') or ''
    name=g('攤位名稱').strip()
    codes=[c.strip() for c in re.split(r'[、,，\s]+',g('第一天')) if c.strip()]
    ti=tidx.get(name, k if k<len(T) and T[k]['name'].strip()==name else None)
    img=''; a=-1
    if ti is not None:
        try:
            im=Image.open('th/%03d.jpg'%ti).convert('RGB')
            b=io.BytesIO(); im.save(b,'JPEG',quality=70); img='data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
            c=im.copy(); c.thumbnail((CW,CH)); x=(ai%COLS)*CW+(CW-c.width)//2; y=(ai//COLS)*CH+(CH-c.height)//2
            atlas.paste(c,(x,y)); a=ai; ai+=1; matched+=1
        except Exception as e: print('img err',name,e)
    L=[]
    for lab,h in LINKS:
        v=g(h).strip()
        if v.startswith('http'): L.append([lab,v.split()[0]])
    circles.append(dict(n=name,p=g('筆名').strip(),t=g('創作者類型').strip(),a=g('商品年齡分類').strip(),th=g('攤位的主題類型').strip(),s=g('販售資訊').strip()[:900],L=L,img=img,ai=a,codes=codes))
    for c in codes: byId[c]=len(circles)-1
b=io.BytesIO(); atlas.save(b,'JPEG',quality=78)
out=dict(circles=circles,byId=byId,atlas='data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode(),acw=CW,ach=CH,acols=COLS,asz=2048,src='蔚藍檔案Only7 完整攤位整理表單（2026/12/16 快照）＋攤位縮圖表')
open('data.js','w').write('window.BAO='+json.dumps(out,ensure_ascii=False)+';')
print('circles',len(circles),'thumbs matched',matched,'codes',len(byId),'atlas KB',len(b.getvalue())//1024)
import os; print('data.js KB',os.path.getsize('data.js')//1024)
