// 自動產生：python3 mk_layout_builder.py（來源 booth-db layout.html 的建模程式）
export function makeLayoutBuilder(T) {
var SCHEMA = "booth-layout/v1", state = null, tableGroup = null;
// 圖片輪廓載入完成後要重建（模擬頁裡的 rebuildItems；導覽裡交給 opt.onAsync）
var onAsync = null; function rebuildItems() { if (onAsync) onAsync(); }
// ===== 物品目錄（cm）。kind=face：w×h 是正面尺寸；其他 kind：w=寬、h=深、ht=高 =====
var CATALOG = [
  {type:"book",cat:"product",name:"本子",w:18.2,h:25.7,color:"#f6d365",qty:true,kind:"face",pose:"flat",thick:0.5},
  {type:"acstand",cat:"product",name:"壓克力立牌",w:8,h:15,color:"#a0e7e5",qty:true,kind:"face",pose:"base",thick:0.3,acrylic:true},
  {type:"postcard",cat:"product",name:"明信片",w:10,h:14.8,color:"#ffd6e0",qty:true,kind:"face",pose:"lean",thick:0.1},
  {type:"sticker",cat:"product",name:"貼紙",w:6,h:6,color:"#c3f0ca",qty:true,kind:"face",pose:"flat",thick:0.05,shape:"rounded"},
  {type:"keychain",cat:"product",name:"壓克力吊飾",w:5,h:6,color:"#d0c4f7",qty:true,kind:"face",pose:"flat",thick:0.3,acrylic:true},
  {type:"fanyou",cat:"product",name:"壓克力飯友（厚壓克力）",w:7,h:10,color:"#b8e0ff",qty:true,kind:"face",pose:"upright",thick:1.0,acrylic:true},
  {type:"deskmat",cat:"product",name:"桌墊",w:60,h:35,color:"#cfd8dc",qty:true,kind:"face",pose:"flat",thick:0.3,shape:"rounded"},
  {type:"shikishi",cat:"product",name:"色紙",w:24.2,h:27.2,color:"#fff3c4",qty:true,kind:"face",pose:"lean",thick:0.3},
  {type:"keeper",cat:"tool",name:"攤主紙片人",w:55,h:1,ht:135,thick:0.6,color:"#f3e6d4",kind:"keeper",shape:"image"},
  {type:"tapestry",cat:"product",name:"掛布",w:50,h:70,color:"#e6ccb2",qty:true,kind:"face",pose:"hang",thick:0.1},
  {type:"backposter",cat:"tool",name:"背板海報（海報架）",w:59.4,h:8,ht:84.1,top:185,color:"#8d99ae",kind:"backposter"},
  {type:"tableposter",cat:"tool",name:"桌上海報",w:29.7,h:6,ht:42,top:62,color:"#adb5bd",kind:"tableposter"},
  {type:"clothposter",cat:"tool",name:"桌巾海報（貼在桌前）",w:42,h:4,ht:29.7,color:"#ced4da",kind:"clothposter"},
  {type:"rack",cat:"tool",name:"層架（有腳）",w:40,h:25,ht:20,color:"#c7cbd1",kind:"rack"},
  {type:"box",cat:"tool",name:"箱型展示台",w:30,h:20,ht:15,color:"#d8d4cc",kind:"box"},
  {type:"tiered",cat:"tool",name:"階梯展示架",w:45,h:20,tiers:3,pitch:14,color:"#3f3d3c",kind:"tiered"},
  {type:"wirenet",cat:"tool",name:"鐵網架",w:45,h:5,ht:60,tilt:10,color:"#2b2b2e",kind:"wirenet"},
  {type:"menu",cat:"tool",name:"品項表（價目表）",w:21,h:29.7,color:"#f8f9fa",kind:"face",pose:"lean",thick:0.2},
  {type:"pricetag",cat:"tool",name:"價目牌",w:9.1,h:5.5,color:"#ffffff",kind:"face",pose:"lean",thick:0.05,leanTilt:0.55},
  {type:"cointray",cat:"tool",name:"零錢盤",w:24,h:12,color:"#9aa0a8",kind:"cointray"},
  {type:"card",cat:"tool",name:"名片",w:9.1,h:5.5,color:"#f1faee",kind:"face",pose:"flat",thick:0.4},
  {type:"custom",cat:"custom",name:"自訂模板（可改形狀、上傳圖）",w:10,h:10,color:"#ffe066",qty:true,kind:"face",pose:"upright",thick:0.3},
  {type:"custombig",cat:"custom",name:"自訂大型物品",w:40,h:30,ht:30,color:"#e9ecef",kind:"box"}
];
var SHAPES=[{id:"rect",name:"長方形"},{id:"rounded",name:"圓角"},{id:"ellipse",name:"圓／橢圓"},{id:"triangle",name:"三角形"},{id:"hexagon",name:"六角形"},{id:"star",name:"星形"},{id:"heart",name:"愛心"},{id:"image",name:"依圖片輪廓"}];
var POLY={triangle:[[50,0],[100,100],[0,100]],hexagon:[[25,0],[75,0],[100,50],[75,100],[25,100],[0,50]],star:[[50,0],[61,35],[98,35],[68,57],[79,91],[50,70],[21,91],[32,57],[2,35],[39,35]],heart:(function(){var p=[];for(var i=0;i<48;i++){var t=i/48*Math.PI*2;var x=16*Math.pow(Math.sin(t),3);var y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);p.push([(x+17)/34*100,(-y+12.5)/30*100]);}return p;})()};
function cssPoly(id){return "polygon("+POLY[id].map(function(p){return p[0].toFixed(1)+"% "+p[1].toFixed(1)+"%";}).join(",")+")";}
var TABLE_PRESETS={half:{w:90,d:60},full:{w:180,d:60}};
var TABLE_H=70;
function cat(type){for(var i=0;i<CATALOG.length;i++)if(CATALOG[i].type===type)return CATALOG[i];return CATALOG[CATALOG.length-2];}
function normalize(it){
  var c=cat(it.type);
  if(it.pose===undefined&&it.ht===undefined&&it.thick===undefined){ // 來自 2D 版
    if(it.type==="menu")it.h=c.h;
    if(c.kind==="backposter"||c.kind==="tableposter"||c.kind==="clothposter"){it.w=c.w;}
  }
  if(c.kind==="face"){if(!it.pose)it.pose=c.pose;if(it.thick==null)it.thick=c.thick;}
  if(it.ht==null&&c.ht!=null)it.ht=c.ht;
  if(it.top==null&&c.top!=null)it.top=c.top;
  if(it.tiers==null&&c.tiers!=null)it.tiers=c.tiers;
  if(it.pitch==null&&c.pitch!=null)it.pitch=c.pitch;
  if(it.tilt==null&&c.tilt!=null)it.tilt=c.tilt;
  if(it.lift==null)it.lift=0;
  if(!it.shape)it.shape=c.shape||"rect";
  if(it.rot==null)it.rot=0;if(it.z==null)it.z=0;
  return it;
}
function fixState(o){if(!o||o.schema!==SCHEMA||!Array.isArray(o.items))return null;o.items.forEach(normalize);if(!o.table)o.table={preset:"half",w:90,d:60,color:"#3d5a80"};if(o.table.neighbors==null)o.table.neighbors=true;
  if(o.table.clothW==null)o.table.clothW=o.table.w;if(o.table.clothD==null)o.table.clothD=o.table.d;if(o.table.clothScale==null)o.table.clothScale=100;if(o.table.clothImg===undefined)o.table.clothImg=null;return o;}
function stageSize(){return {w:state.table.w+60,h:state.table.d+110};}
function tableRect(){var s=stageSize();return {x:30,y:s.h-state.table.d-30,w:state.table.w,h:state.table.d};}
function to3(it){var tr=tableRect();return {x:it.x-(tr.x+tr.w/2),z:it.y-(tr.y+tr.h/2)};}
function std(color,o){var m=new T.MeshStandardMaterial({color:color,roughness:.7,metalness:0});if(o)for(var k in o)m[k]=o[k];return m;}
function metal(color){return new T.MeshStandardMaterial({color:color,roughness:.35,metalness:.6});}
function shadowy(m){m.castShadow=true;m.receiveShadow=true;return m;}
function addMesh(g,geo,mat,x,y,z){var m=shadowy(new T.Mesh(geo,mat));m.position.set(x||0,y||0,z||0);g.add(m);return m;}
function cyl(r,h,mat,seg){return new T.Mesh(new T.CylinderGeometry(r,r,h,seg||12),mat);}
function rod(g,a,b,r,mat){var len=a.distanceTo(b);var m=shadowy(cyl(r,len,mat,8));m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());g.add(m);return m;}

function clothSize(){var tb=state.table,s=(tb.clothScale||100)/100;return {w:Math.max(20,(tb.clothW||tb.w)*s),d:Math.max(20,(tb.clothD||tb.d)*s)};}
function clothMats(color){
  var tb=state.table,W=tb.w,D=tb.d,cs=clothSize();
  var base=std(color,{roughness:.9});
  if(!tb.clothImg)return {top:base,front:base,side:base,base:base};
  var im=imgCache.get(tb.clothImg);if(!im){im=loadImg(tb.clothImg);}if(!(im.complete&&im.naturalWidth)&&!im._clothWait){im._clothWait=true;im.addEventListener("load",function(){buildTable();});}
  function mk(rx,ry,ox,oy){var tx=new T.Texture(im);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.ClampToEdgeWrapping;tx.repeat.set(rx,ry);tx.offset.set(ox,oy);if(im.complete&&im.naturalWidth)tx.needsUpdate=true;return new T.MeshStandardMaterial({map:tx,roughness:.9});}
  // 圖片鋪滿整張桌巾：桌面部分取中間，前垂、側面取延伸出去的部分
  var topH=D+2.5, totalH=cs.d+TABLE_H;
  return {base:base,
    top:mk(W/cs.w,topH/totalH,0.5-W/cs.w/2,(totalH-topH)/totalH),
    front:mk(W/cs.w,(TABLE_H-2.5)/totalH,0.5-W/cs.w/2,0),
    side:mk(D/cs.d,(TABLE_H-2.5)/totalH,0.5-D/cs.d/2,0)};
}
var weaveTex=null;
function stoolWeaveTex(){if(weaveTex)return weaveTex;var c=document.createElement("canvas");c.width=c.height=256;var x=c.getContext("2d");
  x.fillStyle="#e23b3b";x.fillRect(0,0,256,256);
  for(var i=0;i<8;i++)for(var j=0;j<8;j++){var px=i*32,py=j*32;x.fillStyle=((i+j)%2)?"#f05a52":"#cc2f2f";x.fillRect(px+3,py+3,26,26);
    x.fillStyle="#f58a80";x.fillRect(px+3,py+3,26,3);}
  // 孔
  x.fillStyle="#7a1a1a";[[0,0],[128,0],[0,128],[128,128],[64,64],[192,64],[64,192],[192,192]].forEach(function(p){x.beginPath();x.arc(p[0]+16,p[1]+16,4.5,0,Math.PI*2);x.fill();});
  weaveTex=new T.CanvasTexture(c);weaveTex.colorSpace=T.SRGBColorSpace;weaveTex.wrapS=weaveTex.wrapT=T.RepeatWrapping;weaveTex.repeat.set(1,1);return weaveTex;}
function buildStool(parent,cx,cz){
  var g=new T.Group();g.position.set(cx,0,cz);parent.add(g);
  var red=std("#e23b3b",{roughness:.45}),top=new T.MeshStandardMaterial({map:stoolWeaveTex(),roughness:.5});
  var S=32,H=45,th=3;
  var seat=shadowy(new T.Mesh(new T.BoxGeometry(S,th,S),[red,red,top,red,red,red]));seat.position.y=H-th/2;g.add(seat);
  // 座面下緣
  addMesh(g,new T.BoxGeometry(S+1.5,2.2,S+1.5),red,0,H-th-1.0,0);
  var topOff=S/2-3, botOff=S/2+2.5, legTop=H-th-1.5, legW=3.2;
  var corners=[[-1,-1],[1,-1],[-1,1],[1,1]];
  corners.forEach(function(c){
    var a=new T.Vector3(c[0]*topOff,legTop,c[1]*topOff),b=new T.Vector3(c[0]*botOff,0,c[1]*botOff);
    var len=a.distanceTo(b);var m=shadowy(new T.Mesh(new T.BoxGeometry(legW,len,legW),red));
    m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),a.clone().sub(b).normalize());g.add(m);
    var foot=shadowy(new T.Mesh(new T.BoxGeometry(legW+1,1.2,legW+1),red));foot.position.set(b.x,0.6,b.z);g.add(foot);
  });
  // 側面橫桿（四面，離地約 1/3）
  var hy=15,f=hy/legTop,off=botOff+(topOff-botOff)*f+0.6;
  [-1,1].forEach(function(s){
    addMesh(g,new T.BoxGeometry(off*2+legW,3.2,2.2),red,0,hy,s*off);
    addMesh(g,new T.BoxGeometry(2.2,3.2,off*2+legW),red,s*off,hy,0);});
}

function buildTable(){
  while(tableGroup.children.length){tableGroup.remove(tableGroup.children[0]);}
  var W=state.table.w,D=state.table.d,cs=clothSize(),cm=clothMats(state.table.color);
  addMesh(tableGroup,new T.BoxGeometry(W,2.5,D),cm.top,0,TABLE_H-1.25,0);
  addMesh(tableGroup,new T.BoxGeometry(W+.6,TABLE_H-2.5,.6),cm.front,0,(TABLE_H-2.5)/2,D/2+.3); // 前垂（到地面）
  [-1,1].forEach(function(s){addMesh(tableGroup,new T.BoxGeometry(.6,TABLE_H-2.5,D),cm.side,s*(W/2+.3),(TABLE_H-2.5)/2,0);});
  // 桌巾比桌子大：多出來的部分從桌邊垂下（最多 25 cm）
  var dropF=Math.min(25,Math.max(0,(cs.d-D)/2)),dropS=Math.min(25,Math.max(0,(cs.w-W)/2));
  if(dropF>0.5){[-1,1].forEach(function(s){addMesh(tableGroup,new T.BoxGeometry(Math.max(cs.w,W),dropF,.5),cm.base,0,TABLE_H-dropF/2,s*(D/2+1.0));});}
  if(dropS>0.5){[-1,1].forEach(function(s){addMesh(tableGroup,new T.BoxGeometry(.5,dropS,Math.max(cs.d,D)+2),cm.base,s*(W/2+1.0),TABLE_H-dropS/2,0);});}
  // 攤主的塑膠椅凳：方形座面（格紋＋孔）、四支微微外斜的椅腳、側面橫桿、沒有椅背
  buildStool(tableGroup,W/4>25?W/4:0,-D/2-40);
  if(state.table.neighbors){
    [-1,1].forEach(function(s){var nw=90;var g=new T.Group();var m=std("#9aa3ad",{roughness:.9});
      addMesh(g,new T.BoxGeometry(nw,2.5,D),m,0,TABLE_H-1.25,0);addMesh(g,new T.BoxGeometry(nw,TABLE_H-2.5,.6),m,0,(TABLE_H-2.5)/2,D/2+.3);
      g.position.x=s*(W/2+nw/2+.8);tableGroup.add(g);});
  }
}

// ----- 貼圖 -----
var texCache=new Map(),imgCache=new Map();
function loadImg(src,cb){var e=imgCache.get(src);if(e){if(cb){if((e.complete&&e.naturalWidth)||e._failed)cb(e);else e._cbs.push(cb);}return e;}
  e=new Image();e._cbs=cb?[cb]:[];imgCache.set(src,e);
  var done=function(){var a=e._cbs;e._cbs=[];for(var i=0;i<a.length;i++){try{a[i](e);}catch(x){console.warn(x);}}};
  e.onload=function(){done();};
  var url=driveCorsUrl(src);
  if(/^https?:/i.test(url)){e.crossOrigin="anonymous";e.onerror=function(){
    var fb=driveFallbackUrl(src);
    if(fb&&!e._fb){e._fb=true;e.src=fb;return;}
    if(!e._bust){e._bust=true;e.crossOrigin="anonymous";e.src=url+(url.indexOf("?")>=0?"&":"?")+"_r="+Date.now();return;}
    e._failed=true;done();};}
  else{e.onerror=function(){e._failed=true;done();};}
  e.src=url;return e;}
function driveIdOf(u){if(!u)return null;var m=/^drive:([\w-]+)/.exec(u)||/lh3\.googleusercontent\.com\/d\/([\w-]+)/.exec(u)||/drive\.google\.com\/(?:thumbnail|uc|open)\?(?:[^#]*&)?id=([\w-]+)/.exec(u)||/drive\.google\.com\/file\/d\/([\w-]+)/.exec(u);return m?m[1]:null;}
function driveCorsUrl(u){var id=driveIdOf(u);return id?"https://lh3.googleusercontent.com/d/"+id+"=w1000":u;}
function driveFallbackUrl(u){var id=driveIdOf(u);if(!id)return null;return /lh3\.googleusercontent\.com/.test(u)?"https://drive.google.com/thumbnail?id="+id+"&sz=w1000":"https://lh3.googleusercontent.com/d/"+id;}
function imgTex(src){var t=texCache.get(src);if(t)return t;var im=loadImg(src,function(){t.needsUpdate=true;});t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;if(im.complete&&im.naturalWidth)t.needsUpdate=true;texCache.set(src,t);return t;}
function labelTex(it,w,h){var key="lbl|"+it.color+"|"+it.label+"|"+(it.qty||"")+"|"+Math.round(w*10)+"x"+Math.round(h*10);var t=texCache.get(key);if(t)return t;
  var k=256/Math.max(w,h),cw=Math.max(32,Math.round(w*k)),ch=Math.max(32,Math.round(h*k));var c=document.createElement("canvas");c.width=cw;c.height=ch;var x=c.getContext("2d");
  x.fillStyle=it.color;x.fillRect(0,0,cw,ch);x.strokeStyle="rgba(0,0,0,.25)";x.lineWidth=3;x.strokeRect(1.5,1.5,cw-3,ch-3);
  var fs=Math.max(12,Math.min(34,cw/7));x.font="bold "+fs+"px sans-serif";x.fillStyle="#222";x.textAlign="center";x.textBaseline="middle";
  var txt=it.label+(it.qty>1?" ×"+it.qty:"");var lines=[],cur="";for(var i=0;i<txt.length;i++){if(x.measureText(cur+txt[i]).width>cw-10){lines.push(cur);cur=txt[i];}else cur+=txt[i];}lines.push(cur);
  lines.slice(0,4).forEach(function(l,i,a){x.fillText(l,cw/2,ch/2+(i-(a.length-1)/2)*fs*1.15);});
  t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;texCache.set(key,t);return t;}
function keeperTex(it,w,h){var key="keeper|"+it.color+"|"+it.label+"|"+Math.round(w*10)+"x"+Math.round(h*10);var t=texCache.get(key);if(t)return t;
  var k=256/Math.max(w,h),cw=Math.max(32,Math.round(w*k)),ch=Math.max(32,Math.round(h*k));var c=document.createElement("canvas");c.width=cw;c.height=ch;var x=c.getContext("2d");
  x.fillStyle=it.color||"#f3e6d4";x.fillRect(0,0,cw,ch);x.strokeStyle="rgba(0,0,0,.25)";x.lineWidth=3;x.setLineDash([8,6]);x.strokeRect(4,4,cw-8,ch-8);x.setLineDash([]);
  // 簡單人形剪影
  x.fillStyle="rgba(0,0,0,.16)";var hr=cw*.17,cx=cw/2;x.beginPath();x.arc(cx,ch*.27,hr,0,Math.PI*2);x.fill();
  x.beginPath();x.moveTo(cx-cw*.3,ch*.86);x.quadraticCurveTo(cx-cw*.3,ch*.44,cx,ch*.44);x.quadraticCurveTo(cx+cw*.3,ch*.44,cx+cw*.3,ch*.86);x.closePath();x.fill();
  var fs=Math.max(9,Math.min(22,cw/7));x.font="bold "+fs+"px sans-serif";x.fillStyle="#333";x.textAlign="center";x.textBaseline="middle";
  x.fillText(it.label||"攤主紙片人",cx,ch*.9,cw-10);x.font=fs*.85+"px sans-serif";x.fillStyle="#555";x.fillText("上傳去背圖",cx,ch*.9+fs*1.2,cw-10);
  t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;texCache.set(key,t);return t;}
function srcOf(it){return it.img?(it.bgRemove&&it.img.cut?it.img.cut:it.img.src):null;}

// ----- 依圖片透明輪廓取外形（Moore 鄰點追蹤） -----
var contourCache=new Map();
function contourOf(src){
  if(contourCache.has(src))return contourCache.get(src);
  try{return contourCalc(src);}catch(err){console.warn("contour failed",err);contourCache.set(src,null);return null;}
}
function contourCalc(src){
  var im=imgCache.get(src)||loadImg(src);
  if(!(im.complete&&im.naturalWidth)){if(!im._waitContour){im._waitContour=true;im.addEventListener("load",function(){setTimeout(rebuildItems,0);});}return null;}
  var N=96,k=N/Math.max(im.naturalWidth,im.naturalHeight),W=Math.max(4,Math.round(im.naturalWidth*k)),H=Math.max(4,Math.round(im.naturalHeight*k));
  var c=document.createElement("canvas");c.width=W+2;c.height=H+2;var x=c.getContext("2d",{willReadFrequently:true});x.drawImage(im,1,1,W,H);
  var d=x.getImageData(0,0,W+2,H+2).data,GW=W+2,GH=H+2,m=new Uint8Array(GW*GH);
  for(var i=0;i<GW*GH;i++)m[i]=d[i*4+3]>60?1:0;
  // 最大連通區
  var lab=new Int32Array(GW*GH),best=-1,bestN=0,bestStart=-1,L=0;
  for(var s=0;s<GW*GH;s++){if(!m[s]||lab[s])continue;L++;var st=[s],n=0;lab[s]=L;var first=s;
    while(st.length){var p=st.pop();n++;var px=p%GW,py=(p-px)/GW;[[1,0],[-1,0],[0,1],[0,-1]].forEach(function(o){var qx=px+o[0],qy=py+o[1];if(qx<0||qy<0||qx>=GW||qy>=GH)return;var q=qy*GW+qx;if(m[q]&&!lab[q]){lab[q]=L;st.push(q);}});}
    if(n>bestN){bestN=n;best=L;bestStart=first;}}
  if(best<0||bestN<6){contourCache.set(src,null);return null;}
  var D8=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  function on(px,py){return px>=0&&py>=0&&px<GW&&py<GH&&lab[py*GW+px]===best;}
  var sx=bestStart%GW,sy=(bestStart-sx)/GW,cx=sx,cy=sy,bd=4,pts=[[cx,cy]],guard=0;
  while(guard++<20000){var found=false;
    for(var kk=1;kk<=8;kk++){var dd=(bd+kk)%8,nx=cx+D8[dd][0],ny=cy+D8[dd][1];
      if(on(nx,ny)){var pd=(bd+kk-1)%8,bx=cx+D8[pd][0]-nx,by=cy+D8[pd][1]-ny;
        for(var j=0;j<8;j++)if(D8[j][0]===bx&&D8[j][1]===by){bd=j;break;}
        cx=nx;cy=ny;found=true;break;}}
    if(!found)break;if(cx===sx&&cy===sy)break;pts.push([cx,cy]);}
  // 簡化（Douglas-Peucker）
  function dp(a,eps){if(a.length<3)return a;var dmax=0,idx=0,A=a[0],B=a[a.length-1];for(var i=1;i<a.length-1;i++){var dx=B[0]-A[0],dy=B[1]-A[1],l=Math.hypot(dx,dy)||1;var dd2=Math.abs(dy*a[i][0]-dx*a[i][1]+B[0]*A[1]-B[1]*A[0])/l;if(dd2>dmax){dmax=dd2;idx=i;}}
    if(dmax>eps){var l1=dp(a.slice(0,idx+1),eps),l2=dp(a.slice(idx),eps);return l1.slice(0,-1).concat(l2);}return [A,B];}
  if(pts.length>8){var half=Math.floor(pts.length/2);pts=dp(pts.slice(0,half+1),0.7).slice(0,-1).concat(dp(pts.slice(half).concat([pts[0]]),0.7).slice(0,-1));}
  var res=pts.length>=3?pts.map(function(p){return [(p[0]+.5-1)/W,(p[1]+.5-1)/H];}):null; // 0..1，y 向下
  contourCache.set(src,res);return res;
}
function makeShape(it,w,h){
  var s=new T.Shape(),shp=it.shape;
  if(shp==="image"){var src=srcOf(it),pts=src?contourOf(src):null;
    if(pts){pts.forEach(function(p,i){var X=(p[0]-.5)*w,Y=(.5-p[1])*h;if(i)s.lineTo(X,Y);else s.moveTo(X,Y);});s.closePath();return s;}shp="rect";}
  if(shp==="rounded"){var r=Math.min(w,h)*.14,x0=-w/2,y0=-h/2;s.moveTo(x0+r,y0);s.lineTo(x0+w-r,y0);s.quadraticCurveTo(x0+w,y0,x0+w,y0+r);s.lineTo(x0+w,y0+h-r);s.quadraticCurveTo(x0+w,y0+h,x0+w-r,y0+h);s.lineTo(x0+r,y0+h);s.quadraticCurveTo(x0,y0+h,x0,y0+h-r);s.lineTo(x0,y0+r);s.quadraticCurveTo(x0,y0,x0+r,y0);return s;}
  if(shp==="ellipse"){s.absellipse(0,0,w/2,h/2,0,Math.PI*2,false,0);return s;}
  if(POLY[shp]){POLY[shp].forEach(function(p,i){var X=(p[0]/100-.5)*w,Y=(.5-p[1]/100)*h;if(i)s.lineTo(X,Y);else s.moveTo(X,Y);});s.closePath();return s;}
  s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();return s;
}
// 有厚度的形狀薄片：正面在 +z，貼圖貼正面
function slab(it,w,h,t,sideColor,opt){
  var geo=new T.ExtrudeGeometry(makeShape(it,w,h),{depth:t,bevelEnabled:false,curveSegments:24});geo.translate(0,0,-t/2);
  var pos=geo.attributes.position,uv=geo.attributes.uv;for(var i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/w+.5,pos.getY(i)/h+.5);uv.needsUpdate=true;
  var src=srcOf(it),map=src?imgTex(src):labelTex(it,w,h);
  var front=new T.MeshStandardMaterial({map:map,roughness:opt&&opt.acrylic?.25:.65,transparent:!!src,alphaTest:src?.08:0});
  var side=opt&&opt.acrylic?new T.MeshStandardMaterial({color:"#e6f4f8",roughness:.15,transparent:true,opacity:.75}):std(sideColor||"#f2efe8");
  return shadowy(new T.Mesh(geo,[front,side]));
}
function buildFace(it,g){
  var c=cat(it.type),w=it.w,h=it.h,t=Math.max(.03,it.thick||c.thick||.2),acr=!!c.acrylic;
  if(it.type==="book"&&it.pose==="flat")t=Math.min(40,Math.max(1,it.qty||1)*(it.thick||.5));
  var m=slab(it,w,h,t,it.type==="book"?"#f4f1ea":null,{acrylic:acr});
  var p=it.pose;
  if(p==="flat"){m.rotation.x=-Math.PI/2;m.position.y=t/2;g.add(m);}
  else if(p==="upright"){m.position.y=h/2;g.add(m);}
  else if(p==="base"){var r=Math.max(2.5,w*.42);var b=cyl(r,.45,new T.MeshStandardMaterial({color:"#d9eef3",transparent:true,opacity:.45,roughness:.1}),28);b.position.y=.22;g.add(b);m.position.y=h/2+.45;g.add(m);}
  else if(p==="lean"){var a=c.leanTilt||.26;m.rotation.x=-a;m.position.set(0,h/2*Math.cos(a)+.4,-h/2*Math.sin(a));g.add(m);
    var em=std("#5b5048");addMesh(g,new T.BoxGeometry(Math.min(w*.9,w-0.4),.8,1.6),em,0,.4,.6);
    rod(g,new T.Vector3(0,h*.62*Math.cos(a),-h*.62*Math.sin(a)-t),new T.Vector3(0,0,-h*.62*Math.sin(a)-h*.32),.3,em);}
  else if(p==="hang"){var base=g.userData.base||0;var top=it.top&&it.top>h?it.top:(base<1?h+90:h+10);var pm=std("#c9c9c9");
    var pole=shadowy(cyl(.9,top+3,pm,10));pole.position.set(0,(top+3)/2,-1.5);g.add(pole);
    var disc=shadowy(cyl(Math.max(7,w*.15),1.2,pm,18));disc.position.set(0,.6,-1.5);g.add(disc);
    var bar=shadowy(cyl(.5,w+8,pm,8));bar.rotation.z=Math.PI/2;bar.position.set(0,top+1.5,0);g.add(bar);
    m.position.set(0,top-h/2,1.2);g.add(m);}
  if(it.type==="keychain"){var ring=new T.Mesh(new T.TorusGeometry(.8,.15,8,20),metal("#c0c4ca"));if(p==="flat"){ring.rotation.x=-Math.PI/2;ring.position.set(0,t+.15,-h/2-.6);}else{ring.position.set(0,m.position.y+h/2+.6,m.position.z);}g.add(ring);}
}
// ----- 擺攤工具：參考机上空論 takujo.pages.dev 的模型外形 -----
function buildRack(it,g){var W=Math.max(4,it.w),D=Math.max(4,it.h),H=Math.max(3,it.ht),plate=.8,leg=.7,inset=1.3,m=metal(it.color),lh=Math.max(1,H-plate);
  [-(W/2-inset),W/2-inset].forEach(function(x){[-(D/2-inset),D/2-inset].forEach(function(z){var l=shadowy(cyl(leg,lh,m,12));l.position.set(x,lh/2,z);g.add(l);});});
  addMesh(g,new T.BoxGeometry(W,plate,D),m,0,lh+plate/2,0);}
function buildBox(it,g){var H=Math.max(2,it.ht);var geo=new T.ExtrudeGeometry(makeShape(it,it.w,it.h),{depth:H,bevelEnabled:false,curveSegments:24});geo.rotateX(-Math.PI/2);
  var src=srcOf(it);var mats=[src?new T.MeshStandardMaterial({map:imgTex(src)}):std(it.color),std(it.color)];
  if(src){var pos=geo.attributes.position,uv=geo.attributes.uv;for(var i=0;i<pos.count;i++)uv.setXY(i,pos.getX(i)/it.w+.5,-pos.getZ(i)/it.h+.5);}
  var m=shadowy(new T.Mesh(geo,mats));g.add(m);}
function tieredDims(it){var rise=it.pitch>0?it.pitch:14,setback=7,theta=Math.atan2(setback,rise),L=Math.hypot(rise,setback),topX=Math.min(34,rise*1.35),f=(it.tiers-1)*L+topX,shelfD=4.5;return {rise:rise,setback:setback,theta:theta,f:f,shelfD:shelfD,lipH:2.2,depth:shelfD+f*Math.sin(theta)+1.5};}
function buildTiered(it,g){var n=Math.max(1,Math.min(6,it.tiers|0)),W=it.w,dm=tieredDims(it),m=std(it.color),m2=std(it.color,{side:T.DoubleSide});
  var front=dm.depth/2-dm.shelfD,u=Math.sin(dm.theta),c=Math.cos(dm.theta);
  var back=addMesh(g,new T.BoxGeometry(W,dm.f,1),m,0,dm.f/2*c,front-dm.f/2*u);back.rotation.x=-dm.theta;
  for(var l=0;l<n;l++){var y=l*dm.rise,z=front-l*dm.setback;addMesh(g,new T.BoxGeometry(W,1,dm.shelfD+.6),m,0,y+.5,z+dm.shelfD/2);addMesh(g,new T.BoxGeometry(W,dm.lipH,.6),m,0,y+1+dm.lipH/2,z+dm.shelfD-.3);}
  var yy=dm.f*c,b=front-dm.f*u-.6,sh=new T.Shape();sh.moveTo(dm.depth/2,0);sh.lineTo(b,yy);sh.lineTo(b,0);sh.closePath();var sg=new T.ShapeGeometry(sh);
  [-1,1].forEach(function(s){var r=shadowy(new T.Mesh(sg,m2));r.rotation.y=-Math.PI/2;r.position.set(s*W/2,0,0);g.add(r);});
  it.h=+dm.depth.toFixed(1);}
function buildWire(it,g){var W=Math.max(10,Math.min(150,it.w)),H=Math.max(10,Math.min(150,it.ht)),tilt=Math.max(0,Math.min(30,it.tilt||0))*Math.PI/180,strut=Math.max(8,H*.22),depth=H*Math.sin(tilt)+strut+3,l=depth/2-2,m=metal(it.color);
  var panel=new T.Group();panel.position.set(0,1,l);panel.rotation.x=-tilt;g.add(panel);
  var nx=Math.max(1,Math.round(W/5)),fx=W/nx,ny=Math.max(1,Math.round(H/5)),fy=H/ny;
  for(var i=0;i<=nx;i++){var tk=(i===0||i===nx)?.55:.3;var b=new T.Mesh(new T.BoxGeometry(tk,H,tk),m);b.castShadow=true;b.position.set(-W/2+i*fx,H/2,0);panel.add(b);}
  for(var j=0;j<=ny;j++){var e=(j===0||j===ny),tk2=e?.55:.3;var b2=new T.Mesh(new T.BoxGeometry(W+(e?.55:0),tk2,tk2),m);b2.castShadow=true;b2.position.set(0,j*fy,e?0:.3);panel.add(b2);}
  var src=srcOf(it);if(src){var pw=W*.55,ph=pw*((it.img&&it.img.ratio)||1);if(ph>H*.8){ph=H*.8;pw=ph/((it.img&&it.img.ratio)||1);}var pc=slab(it,pw,ph,.1);pc.position.set(0,H/2,.9);panel.add(pc);}
  [-1,1].forEach(function(s){var x=s*(W/2-3);addMesh(g,new T.BoxGeometry(3.5,1,5),m,x,.5,l-1);var d=H*.62;rod(g,new T.Vector3(x,1+d*Math.cos(tilt),l-d*Math.sin(tilt)-.5),new T.Vector3(x,0,l-H*Math.sin(tilt)*.62-strut),.35,m);});
  it.h=+depth.toFixed(1);}
function buildBackPoster(it,g){var w=it.w,h=it.ht,top=Math.max(h+5,it.top||185),pm=std("#c9c9c9");var p=slab(it,w,h,.2);p.position.y=top-h/2;g.add(p);
  var pole=shadowy(cyl(1.1,top+4,pm,10));pole.position.set(0,(top+4)/2,-1.2);g.add(pole);
  var r=Math.max(9,w*.18),disc=shadowy(cyl(r,1.4,pm,18));disc.position.set(0,.7,-1.2);g.add(disc);
  var bar=shadowy(cyl(.7,w+4,pm,8));bar.rotation.z=Math.PI/2;bar.position.set(0,top+1.5,-1.2);g.add(bar);}
function buildTablePoster(it,g){var w=it.w,h=it.ht,a=Math.max(h+3,it.top||62),pm=std("#c9c9c9");
  var pole=shadowy(cyl(.9,a+3,pm,10));pole.position.set(0,(a+3)/2,-1.5);g.add(pole);var disc=shadowy(cyl(7,1.2,pm,16));disc.position.set(0,.6,-1.5);g.add(disc);
  var bar=shadowy(cyl(.5,w+8,pm,8));bar.rotation.z=Math.PI/2;bar.position.y=a+1.5;g.add(bar);var p=slab(it,w,h,.1);p.position.set(0,a-h/2,1.2);g.add(p);}
// 攤主紙片人：薄紙板人形，站在地面，正面朝走道（+z），正反面都看得到
function buildKeeper(it,g){var w=Math.max(5,it.w||55),h=Math.max(10,it.ht||135),t=Math.max(.2,it.thick||.6);
  var m=slab(it,w,h,t,"#e6dcc8");
  if(!srcOf(it)){m.material[0].map=keeperTex(it,w,h);m.material[0].needsUpdate=true;}
  m.material[0].side=T.DoubleSide;m.material[1].side=T.DoubleSide;
  m.position.y=h/2;g.add(m);
  // 背面小支撐腳（紙板三角撐）
  var fw=Math.max(3,Math.min(10,w*.16)),fd=Math.max(6,Math.min(16,h*.1)),fh=Math.min(h*.45,Math.max(12,h*.3)),sm=std("#d9cfbd",{side:T.DoubleSide});
  var sh=new T.Shape();sh.moveTo(0,0);sh.lineTo(fd,0);sh.lineTo(0,fh);sh.closePath();
  var fg=new T.ExtrudeGeometry(sh,{depth:fw,bevelEnabled:false});fg.rotateY(Math.PI/2);fg.translate(-fw/2,0,-t/2); // 支撐腳往桌後（-z）伸出
  [-1,1].forEach(function(sd){var f=shadowy(new T.Mesh(fg,sm));f.position.x=sd*w*.28;g.add(f);});}
function buildClothPoster(it,g){var p=slab(it,it.w,it.ht,.1);g.add(p);}
function roundedRectShape(w,d,inset){var s=new T.Shape(),W=w-inset*2,D=d-inset*2,r=Math.min(W,D)/2,x0=-W/2,y0=-D/2;s.moveTo(x0+r,y0);s.lineTo(x0+W-r,y0);s.absarc(x0+W-r,0,r,-Math.PI/2,Math.PI/2,false);s.lineTo(x0+r,y0+D);s.absarc(x0+r,0,r,Math.PI/2,Math.PI*1.5,false);return s;}
function buildTray(it,g){var w=Math.max(12,it.w),d=Math.max(8,it.h),m=new T.MeshStandardMaterial({color:it.color,roughness:.25,metalness:.7});
  var outer=roundedRectShape(w,d,0),hole=roundedRectShape(w,d,2.6);outer.holes.push(new T.Path(hole.getPoints(24)));
  var rim=new T.ExtrudeGeometry(outer,{depth:1.3,bevelEnabled:false,curveSegments:20});rim.rotateX(-Math.PI/2);g.add(shadowy(new T.Mesh(rim,m)));
  var fl=new T.ExtrudeGeometry(roundedRectShape(w,d,2.4),{depth:.2,bevelEnabled:false,curveSegments:20});fl.rotateX(-Math.PI/2);g.add(shadowy(new T.Mesh(fl,m)));
  [[.24,.12,1.32,"#d8c065"],[.3,-.16,1.13,"#c9cdd3"],[.14,-.05,1.13,"#c9cdd3"],[-.28,.2,1,"#b87333"]].forEach(function(c){var k=shadowy(cyl(c[2],.17,std(c[3],{metalness:.6,roughness:.3}),20));k.position.set(w*c[0],.4,d*c[1]);g.add(k);});
  addMesh(g,new T.BoxGeometry(Math.min(16,w-7.5),.08,Math.min(16,w-7.5)*7.6/16),std("#d8e2c8"),-w*.15,.3,0).rotation.y=.1;}

// ----- 物品高度：桌面／地面，或放在箱型台、層架、平放物品上 -----
var SUPPORT={box:1,rack:1,custombig:1};
function topOf(it){if(it.type==="rack"||SUPPORT[it.type])return it.ht||0;return it.thick||0;}
function inside(px,pz,sup){var p=to3(sup),r=sup.rot*Math.PI/180,dx=px-p.x,dz=pz-p.z,lx=dx*Math.cos(r)+dz*Math.sin(r),lz=-dx*Math.sin(r)+dz*Math.cos(r);return Math.abs(lx)<=sup.w/2&&Math.abs(lz)<=sup.h/2;}
function computeBases(){var W=state.table.w,D=state.table.d,bases={};
  function ground(x,z){return (Math.abs(x)<=W/2&&Math.abs(z)<=D/2)?TABLE_H:0;}
  var sups=state.items.filter(function(i){return SUPPORT[i.type];});
  sups.forEach(function(s){var p=to3(s);bases[s.id]=ground(p.x,p.z);});
  var flats=[];
  state.items.slice().sort(function(a,b){return a.z-b.z;}).forEach(function(it){if(SUPPORT[it.type])return;var p=to3(it),b=ground(p.x,p.z);
    if(it.type==="backposter"&&b===TABLE_H&&p.z<-D/2+2)b=0;
    if(it.type==="keeper")b=0; // 攤主紙片人一律站在地面
    sups.forEach(function(s){if(inside(p.x,p.z,s))b=Math.max(b,bases[s.id]+topOf(s));});
    if(it.pose==="flat")flats.forEach(function(f){if(inside(p.x,p.z,f))b=Math.max(b,bases[f.id]+((f.type==="book")?Math.min(40,Math.max(1,f.qty||1)*(f.thick||.5)):(f.thick||0)));});
    bases[it.id]=b+(it.lift||0);
    if(it.pose==="flat"&&cat(it.type).kind==="face")flats.push(it);});
  return bases;}

var groups={};
function buildItem(it,base){var g=new T.Group();g.userData.id=it.id;g.userData.base=base;var k=cat(it.type).kind;
  try{
    if(k==="face")buildFace(it,g);else if(k==="rack")buildRack(it,g);else if(k==="box")buildBox(it,g);else if(k==="tiered")buildTiered(it,g);
    else if(k==="wirenet")buildWire(it,g);else if(k==="backposter")buildBackPoster(it,g);else if(k==="tableposter")buildTablePoster(it,g);
    else if(k==="clothposter")buildClothPoster(it,g);else if(k==="cointray")buildTray(it,g);else if(k==="keeper")buildKeeper(it,g);
  }catch(e){console.warn("build failed",it.type,e);}
  if(it.r18){var bb=new T.Box3().setFromObject(g);var tt=r18Sprite();tt.position.set(0,(isFinite(bb.max.y)?bb.max.y:10)+3,0);g.add(tt);}
  if(it.tiltDeg){var inner=new T.Group();while(g.children.length)inner.add(g.children[0]);inner.rotation.x=it.tiltDeg*Math.PI/180;g.add(inner);}
  placeGroup(g,it,base);return g;}
var r18Tex=null;function r18Sprite(){if(!r18Tex){var c=document.createElement("canvas");c.width=96;c.height=48;var x=c.getContext("2d");x.fillStyle="#d6336c";x.beginPath();x.roundRect?x.roundRect(2,2,92,44,10):x.rect(2,2,92,44);x.fill();x.fillStyle="#fff";x.font="bold 30px sans-serif";x.textAlign="center";x.textBaseline="middle";x.fillText("R18",48,25);r18Tex=new T.CanvasTexture(c);r18Tex.colorSpace=T.SRGBColorSpace;}
  var s=new T.Sprite(new T.SpriteMaterial({map:r18Tex,depthTest:false}));s.scale.set(8,4,1);s.renderOrder=999;s.userData.noPick=true;return s;}
function placeGroup(g,it,base){var p=to3(it);
  if(it.type==="clothposter"){var cy=Math.max(it.ht/2+3,TABLE_H-4-it.ht/2)+(it.lift||0);g.position.set(Math.max(-state.table.w/2,Math.min(state.table.w/2,p.x)),cy,state.table.d/2+.8);g.rotation.y=0;return;}
  g.position.set(p.x,base,p.z);g.rotation.y=-it.rot*Math.PI/180;}
function disposeGroup(g){g.traverse(function(o){if(o.geometry)o.geometry.dispose();});}
var build = function (st, opt) {
  opt = opt || {}; if (opt.onAsync) onAsync = opt.onAsync;
  st = JSON.parse(JSON.stringify(st));
  if (!fixState(st)) return null;
  st.table.neighbors = false;
  if (!opt.r18) st.items = st.items.filter(function (it) { return !it.r18; });
  state = st; tableGroup = new T.Group(); buildTable();
  var root = new T.Group(); root.add(tableGroup);
  var bases = computeBases();
  st.items.slice().sort(function (a, b) { return a.z - b.z; }).forEach(function (it) { var g = buildItem(it, bases[it.id] || 0); g.userData.item = it; g.userData.isItem = true; root.add(g); });
  return { group: root, w: st.table.w, d: st.table.d };
};
build.catName = function (type) { return cat(type).name; };
return build;
}
