# 台灣各縣市活動快速查詢

**網站：<https://michaeltravel.net/>**（每天台灣時間早上 5 點自動更新）

首頁是全站封面（`node build-home.js` 依 `public/tools.json` 與 `data/posters.json` 產生）；活動快查在 <https://michaeltravel.net/events/>，舊的 `michaeltravel.net/?q=…` 分享連結會自動轉過去。

用政府開放資料快速查詢台灣各縣市的**觀光活動**、**縣市政府文化單位活動**與**宗教活動**，可在終端機直接看結果，或輸出成 Markdown、可篩選的網頁、JSON。

## 各縣市活動頁（/events/<縣市>/）

22 縣市各有一頁，例如 <https://michaeltravel.net/events/kaohsiung/>。`node build-site.js` 產生 data.json 後會自動執行 `build-cities.js` 產生這些頁面並加入網站地圖；頁面不放進儲存庫，每日部署時重新產生。活動少於 3 筆的縣市頁不給搜尋引擎收錄。

## 金質好客民宿快查

網址：<https://michaeltravel.net/bnb/>。第2屆好客民宿金質獎（2026）80 家得獎民宿，依五大主題與縣市篩選，附地址、電話、地圖、房價與介紹。

- 得獎名單與對應的觀光署旅宿 ID：`data/golden-bnb-2026.json`（下一屆名單出爐時改這個檔）
- `node build-bnb.js` 從觀光署旅宿開放資料抓最新地址電話，輸出 `public/bnb/data.json`，每日排程會一起更新

## 新增其他查詢頁

網站最上方的「本站查詢工具」卡片、首頁封面的專區卡片和 sitemap 都從 `public/tools.json` 產生。新增查詢頁時：

1. 在 `public/<資料夾>/index.html` 做新頁面，`<header>` 前放 `<nav class="hub" id="hub" aria-label="本站查詢工具"></nav>`，`</body>` 前放 `<script src="/hub.js" defer></script>`
2. 在 `public/tools.json` 加一筆（path、icon、title、desc、changefreq）

所有頁面的導覽卡片和網站地圖就會自動多出這一頁。

### 首頁主題列車

首頁最上方的火車也是由 `public/tools.json` 產生，一個專區一節車廂，新增專區會自動多一節。車廂顏色與窗景插畫在 `home-scenes.js`（沒畫的會先用圖示代替），動畫與操作在 `public/home-train.js`，樣式在 `public/home.css`。改了後兩個檔，請把 `build-home.js` 裡的 `?v=` 數字加一，訪客才會立刻拿到新版。

分享首頁到臉書、LINE 時的封面圖是 `public/home-cover.png`，要換圖就改 `build-cover.js` 再執行 `node build-cover.js`（需要 playwright，不在每日流程內）。換圖時請用新檔名，並保留舊的 `og.png`、`home-cover.png`：已分享的舊貼文仍會抓舊圖，刪掉會變空白。

### 鐵道與不開車旅遊攻略（/guides/）

從舊站 [taiwan-travel-guide](https://github.com/michro1313-LCY/taiwan-travel-guide) 搬來的 17 篇走讀攻略。內容在 `data/guides.json`，海報圖在 `public/guides/img/`。新增或修改攻略後執行 `node build-guides.js`，會重新產生 `public/guides/` 的清單頁和每篇攻略頁（`rail: true` 的攻略會出現在「鐵道車站」分類）。每天的自動部署也會重跑一次。

### 鐵道圖文專區（/rail-history/、/train-numbers/）

- **臺鐵歷史演進 1887–2026**：十集圖文，內容在 `data/rail-history.md`，海報 `rh01〜rh10`
- **臺鐵車次解密**：七篇圖文（車次方向解密 EP.01–03、車次編號解密 EP.01 基礎／進階篇、EP.02、EP.03），內容在 `data/train-numbers.md`，海報 `td01〜td07`

兩者都由 `node build-series.js` 產生（設定在檔案開頭的 `SERIES`）。Markdown 裡「## 篇次｜標題（年代）」為一篇，篇內放 `![說明](rh01)` 這種海報 id；「## 目錄」會換成縮圖目錄；「# 大標」是系列分隔。海報圖與海報牆共用 `public/guides/posters/img/`，海報牆有對應分類，點大圖可連回專區該篇。新增系列：放好 md 與海報、在 `SERIES` 加一筆、`data/posters.json` 加海報、`public/tools.json` 加卡片。

### Taiwan PASS 省錢玩台灣（/taiwan-pass/）

網址：<https://michaeltravel.net/taiwan-pass/>。台鐵連續三日與 PASS 費用試算，附台鐵直達班次、台灣好行時刻與景點查詢。`public/taiwan-pass/` 是由獨立的試算專案產生（該專案的 `scripts/build-michaeltravel.cjs`），請不要直接改。部署時 `optimize-taiwan-pass.js` 會把整包資料拆成小檔再上線，儲存庫裡保留原始版本；有新版時照常放入新檔即可。台鐵班表由 `update-rail.js` 在每次部署前從台鐵開放資料自動更新（約 60 天，結果不存回儲存庫），不必手動處理；抓不到時沿用上次成功的班表。票價、景點與台灣好行仍是快照，不會每天更新。

**票價預設**：`pass-prices.js` 在部署時把預設改成定價票（成人 2,500 元、兒童 1,700 元），五折票留給已買到的人選。票價或方案有變時改這個檔。

**三天兩夜路線**：內容在 `data/taiwan-pass-routes.json`（出發地、車次、每天行程、要預約的事、休館日）。部署時 `build-pass-routes.js` 用當月班表與票價算出時刻和價差，再插進這一頁；換新班表時會自動重算，車次若已停駛會在部署紀錄列出警告，頁面也會提示改查其他班次。改票價或路線只改這個 JSON。同一區的「自由配」讓訪客自選每天的地點、車次與景點，程式在 `pass-routes-mix.js`，也是部署時一起插入。

### 臺鐵青少年優惠車次查詢（/youth-discount/）

網址：<https://michaeltravel.net/youth-discount/>。選起訖站與日期，列出 5／7／8 折直達車次、時刻與票價。`public/youth-discount/` 由獨立的查詢專案產生（`build-michaeltravel.py`），請不要直接改。班表約 60 天，每月最後一天更新；每日排程不會更新這一頁。

## 需求

- [Node.js](https://nodejs.org/) 18 以上（不需安裝任何套件）
- 第一次執行需要網路，程式會自動下載資料並快取在 `.cache/` 資料夾

## 四支程式

| 程式 | 查什麼 | 資料來源 |
| --- | --- | --- |
| `tw-events.js` | 各縣市觀光活動 | 交通部觀光署 觀光資訊資料庫 |
| `tw-culture.js` | 縣市政府文化單位的藝文活動 | 文化部 文化藝術活動 |
| `tw-all.js` | 觀光＋文化合併清單 | 上面兩者 |
| `tw-religion.js` | 宗教活動（寺廟慶典、遶境、法會…） | 內政部 全國宗教資訊網＋上面兩者 |

## 快速開始

在這個資料夾開啟終端機：

```bash
node tw-events.js --city 台中 --days 30
```

```bash
node tw-culture.js --type 展覽 --city 高雄
```

```bash
node tw-all.js --days 60 --md all.md
```

```bash
node tw-religion.js 媽祖 --days 60
```

每支程式都可以加 `-h` 看完整說明，例如 `node tw-religion.js -h`。

## 共用參數

四支程式都支援以下參數，可自由組合：

| 參數 | 說明 | 範例 |
| --- | --- | --- |
| 關鍵字 | 直接寫在指令後面；多個詞要全部符合 | `node tw-events.js 煙火` |
| `--city` | 指定縣市，「台／臺」皆可，逗號分隔；「新竹」「嘉義」會同時包含市與縣 | `--city 台南,高雄` |
| `--days` | 往後看幾天（預設 30） | `--days 90` |
| `--md 檔名` | 輸出 Markdown 清單（依縣市分表，附目錄） | `--md 活動.md` |
| `--html 檔名` | 輸出網頁，打開後可即時以關鍵字、縣市、類別、免費篩選 | `--html 活動.html` |
| `--json` | 以 JSON 輸出，方便串接其他程式 | `--json > data.json` |
| `--refresh` | 忽略快取，強制重新下載資料 | |

## 各程式專屬參數

### tw-events.js（觀光活動）

- `--gov`：只看縣市政府發布的活動，排除交通部觀光署與國家風景區

### tw-culture.js（文化活動）

預設只列出縣市政府文化單位（文化局／文化處、市立縣立博物館、圖書館、藝術中心、鄉鎮公所等）主辦或演出的活動。

- `--type`：指定類別，例如 `--type 展覽,音樂`。可用類別：音樂、戲劇、舞蹈、親子、獨立音樂、展覽、講座、電影、綜藝、競賽、徵選、演唱會、研習課程、閱讀、其他
- `--all`：也包含中央機關、國立館所與民間團體的活動

### tw-all.js（觀光＋文化合併）

- `--gov`：觀光活動也只留縣市政府發布的
- `--all`：文化活動包含全部單位

### tw-religion.js（宗教活動）

- **神明別名自動展開**：查「媽祖」也會找到天上聖母、天后；查「土地公」會找到福德正神、伯公；查「王爺」會找到千歲、王船。用 `--gods` 列出全部 22 組別名
- **農曆自動換算**：寺廟登記的慶典多為農曆日期，程式會換算成查詢期間內的國曆日期，並在類型欄標示原本的農曆日（例如「寺廟慶典・農曆3/23」）
- `--big`：只看觀光署、文化部公告的大型活動，排除寺廟登記的例行慶典

```bash
node tw-religion.js 土地公 --city 台南 --days 120
```

```bash
node tw-religion.js 遶境 --big --days 180 --md 遶境.md
```

## 資料來源與更新

| 資料 | 提供單位 | 更新頻率 | 程式快取 |
| --- | --- | --- | --- |
| [觀光資訊資料庫—活動](https://data.gov.tw/dataset/7778) | 交通部觀光署（彙整各縣市政府與國家風景區） | 每日 | 12 小時 |
| [文化藝術活動](https://cloud.culture.tw/) | 文化部 | 隨時 | 12 小時 |
| [全國宗教資訊網—慶(祭)典](https://data.gov.tw/dataset/8209) | 內政部 | 不定期 | 7 天 |

資料下載失敗時，程式會改用上次的快取並顯示提醒。

## 已知限制

- **各縣市收錄量不一**：觀光資料以新北、臺東、花蓮、高雄、臺南最多；臺北、基隆、新竹、雲林、嘉義市較少。查不到活動的縣市，程式會列出該縣市的官方觀光網站
- **重複活動**：同一活動常由縣市政府與觀光署各發布一次，程式會合併名稱、縣市、日期都相同的項目，但名稱略有不同時仍會各列一筆
- **文化單位判斷**：依主辦單位名稱判斷是否屬縣市政府體系，偶爾會納入非文化業務的局處（如警察局、地政局）
- **宗教活動**：
  - 內政部慶典資料最近一次更新為 2025 年 12 月，部分慶典名稱只寫「祭典」，需從寺廟名稱判斷
  - 大型遶境、進香要等觀光署公告後才會出現
  - 觀光／文化活動是用名稱中的宗教用語判斷，少數非宗教活動（如耶誕市集、兒童劇）也會被納入
- **農曆換算**：閏月不重複過節；小月沒有三十日時，三十日的慶典改在該月最後一天

## 檔案說明

| 檔案 | 說明 |
| --- | --- |
| `tw-*.js` | 四支查詢程式；`tw-events.js` 也是其他三支共用的核心 |
| `*.md`、`*.html` | 用 `--md`、`--html` 產生的清單與網頁，可隨時重新產生 |
| `.cache/` | 下載的原始資料快取，可直接刪除，下次執行會重新下載 |

## 公開網站（public/）

`build-site.js` 會合併觀光、文化、宗教三份資料，產生 `public/data.json`；`public/` 資料夾裡的 `index.html`、`app.js`、`style.css`、`avatar.png` 就是整個網站。

```bash
node build-site.js            # 產生未來 90 天的資料
npx serve public              # 本機預覽（網頁用 fetch 讀 data.json，不能直接雙擊開啟）
```

網站功能：觀光活動／藝文展演／廟會慶典分頁、縣市、日期（今天、這個週末、7 天、30 天）、類別、只看免費、關鍵字（神明別名自動展開），篩選條件會寫進網址，可直接分享。「全部」分頁不含寺廟例行慶典，避免洗版。
