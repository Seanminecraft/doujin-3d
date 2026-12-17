# 從 booth-db 的 layout.html 擷取攤位擺設建模程式，產生 layout_builder.js（重用同一套建模，不另外重寫）
import sys
src = sys.argv[1] if len(sys.argv) > 1 else '/workspace/booth-layout-link/src/site/layout.html'
L = open(src, encoding='utf-8').read().split('\n')
def R(a, b): return '\n'.join(L[a-1:b])
assert 'var CATALOG' in L[214] and 'var TABLE_H' in L[242] and 'function std(' in L[322] and 'function disposeGroup' in L[546], 'layout.html 行號變了，請更新擷取範圍'
body = '\n'.join([R(214, 243), R(248, 248), R(252, 270), R(299, 301), R(323, 547)])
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
