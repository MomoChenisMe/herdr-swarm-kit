# swarm-quest

在 herdr-core（`hc`）上做的跨三家 swarm：Claude Code、Codex、Antigravity 在同一塊看板上分工，做一款原創線上遊戲的初版（`GAME.md`）。做法參考 Antigravity 內建的 swarm 模式（一個不做事的隊長、共用看板、`@名字` 叫醒、驗收員），但每個隊員都是各家自己的命令列工具。

## 做出來的樣子

下面是 2026-12-04 一次彩排的成品，從開團到收團約 45 分鐘、看板上 35 則貼文。遊戲叫《織雲記》，名字、世界觀、角色和怪物都是團長和畫師自己想的；每次開團都會做出不同的遊戲。

登入畫面：

![登入畫面](docs/screenshots/login.jpg)

兩個瀏覽器視窗同時在主城，互相看得到、聊天會冒在頭上：

![兩個視窗](docs/screenshots/two-windows.jpg)

打怪地圖，兩個人合打同一隻，技能「旋風梭」和傷害數字：

![打怪地圖](docs/screenshots/field.jpg)

主城和 NPC 對話：

![主城](docs/screenshots/town.jpg)

![NPC 對話](docs/screenshots/npc.jpg)

畫師（Codex）開工時先畫的風格代表圖，後面的圖都照它畫：

![風格代表圖](docs/screenshots/style-ref.jpg)

分工：團長（Claude Code）寫規格、分工、驗收，不寫程式；工匠（Claude Code）寫遊戲和伺服器；畫師（Codex）畫全部的圖；斥候（Antigravity）寫地圖和怪物資料，開兩個瀏覽器視窗實際玩過才驗收。

## 需要

- [herdr-core](https://herdr.dev/core/)（`hc`，這裡用 0.1.23 測過）
- Python 3（只用標準函式庫）
- 三家的命令列工具，都要先登入：Claude Code、Codex、Antigravity（`agy`）
- 遊戲本身只要 Node.js，不裝套件

## 零件

| swarm 的東西 | 這裡怎麼做 |
|---|---|
| 共用看板 | herdr-core 的共用文件 `swarm-board`（`doc.get`／`doc.set`，經 `hc connect`）。寫入要帶讀到的版本，兩個人同時寫，後寫的會被擋下、重讀再寫，不會互蓋 |
| `@名字` 叫醒 | `swarm post` 把貼文用 `hc send` 打進被點名的人的終端機 |
| 等有人貼文 | `swarm wait`：訂閱 `hc events --doc swarm-board` |
| 誰在忙、誰在等 | 各家自己回報的狀態（OSC 7501），`swarm status` 和 Herdr 側欄 |
| 加隊員／移除 | `swarm add`（`hc run --bg`）／`swarm kill` |
| 看板畫面 | `swarm watch`（任何終端機都能跑，不用安裝）；另有 Herdr 的 mod `swarm/herdr-mod/swarm-board`（選用，沒裝） |

## 怎麼開團

1. 在 Herdr 裡這個資料夾開一個 Claude Code，跟它說目標。它讀 `CLAUDE.md` 就知道自己是團長。
2. 團長 `swarm init`、`swarm add` 三個隊員，隊員出現在團長底下。
3. 側欄出現「等你處理」時，是某個隊員要你同意（第一次進資料夾、第一次用看板指令）。

## 各家在 hc 裡要注意的（2026-12-04 實測）

- **Claude Code**：新資料夾先問要不要信任，預設選項是「No, exit」。`--allowedTools` 會把後面的字都當成工具名，提示詞要放在它前面。
- **Codex**：要用 `codex --no-daemon -s workspace-write -c sandbox_workspace_write.network_access=true`。預設沙盒連不到 hc，`hc send` 失敗（`unavailable`），而且它可能不顯示錯誤就回「ok」。信任資料夾的畫面不回報狀態，`swarm status` 和 `swarm watch` 會直接看畫面，標成卡住。
- **Antigravity**（`agy -i`）：信任資料夾、執行看板指令都會先問（選 2「這次對話都允許 `./swarm/swarm`」就不再問）；它工作中收到的訊息會排進佇列，做完手上的才處理，看板上會標「排隊中」。

## 看板畫面

```sh
./swarm/swarm watch        # 在 Herdr 開一個分頁跑它：看板或隊員一有變化就重畫，Ctrl-C 離開
```

### Herdr 看板面板（選用）

```sh
herdr-app check swarm/herdr-mod/swarm-board      # 只檢查，不安裝
cp -R swarm/herdr-mod/swarm-board ~/.config/herdr-app/mods/   # 安裝（會改到你的 Herdr，先確定）
```

面板讀這個資料夾的 `swarm/swarm`。放在別的地方時，在面板的 localStorage 設 `swarm` 為它的路徑。

## 授權

[MIT](LICENSE)
