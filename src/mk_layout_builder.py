# 從 booth-db 的 layout.html 擷取攤位擺設建模程式，產生 layout_builder.js（重用同一套建模，不另外重寫）
import sys
src = sys.argv[1] if len(sys.argv) > 1 else '/workspace/booth-layout-link/src/site/layout.html'
L = open(src, encoding='utf-8').read().split('\n')
def R(a, b): return '\n'.join(L[a-1:b])
def F(pred, start=0):
    for i in range(start, len(L)):
        if pred(L[i]): return i
    raise AssertionError('layout.html 結構變了，找不到擷取位置')
a = F(lambda l: l.startswith('var CATALOG'))
if a > 0 and L[a-1].startswith('// ===== 物品目錄'): a -= 1
b = F(lambda l: l.startswith('var TABLE_H'), a)
c = F(lambda l: l.startswith('function cat(type)'), b)
n = F(lambda l: l.startswith('function normalize(it)'), c)
fx = F(lambda l: l.startswith('function fixState(o)'), n)
fe = F(lambda l: l.startswith('function load()'), fx) - 1
s1 = F(lambda l: l.startswith('function stageSize()'), fe)
t3 = F(lambda l: l.startswith('function to3(it)'), s1)
st = F(lambda l: l.startswith('function std(color'), t3)
dg = F(lambda l: l.startswith('function disposeGroup'), st)
body = '\n'.join(['\n'.join(L[a:b+1]), L[c], '\n'.join(L[n:fe+1]), '\n'.join(L[s1:t3+1]), '\n'.join(L[st:dg+1])])
out = '''// 自動產生：python3 mk_layout_builder.py（來源 booth-db layout.html 的建模程式）
export function makeLayoutBuilder(T) {
var SCHEMA = "booth-layout/v1", state = null, tableGroup = null;
// 圖片輪廓載入完成後要重建（模擬頁裡的 rebuildItems；導覽裡交給 opt.onAsync）
var onAsync = null; function rebuildItems() { if (onAsync) onAsync(); }
''' + body + '''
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
'''
open('layout_builder.js', 'w', encoding='utf-8').write(out)
print('layout_builder.js', len(out))
