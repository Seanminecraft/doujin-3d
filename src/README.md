# 3D 會場導覽原始碼

這裡是還沒打包、也還沒壓縮的原始碼。網站公開頁面用的是上一層的 `index.html`，那是打包後的單一檔案。

## 檔案

- `app.js`：導覽程式。可直接閱讀與修改。
- `shell.html`：網頁外框，包含標題「試行版」。裡面的 `/*DATA*/` 和 `/*APP*/` 會在打包時被換掉。
- `data.js`：攤位資料與縮圖，由 `prep.py` 產生。
- `prep.py`：從 `rows_meta.json`、`thumbs.json` 和 `th/` 裡的縮圖產生 `data.js`。
- `build.py`：把 `shell.html`、`data.js`、`app.bundle.js` 合成單一 HTML。
- `package.json`：相依套件，Three.js 0.160。

## 重新打包

在這個資料夾執行：

```bash
npm install
npx esbuild app.js --bundle --minify --format=iife --outfile=app.bundle.js
python3 build.py
```

`build.py` 會寫出 `蔚藍檔案Only7_3D導覽.html`。要更新公開頁面時，把它複製成上一層的 `index.html`。

若要重做攤位資料，先執行 `python3 prep.py`，再做上面的打包。
