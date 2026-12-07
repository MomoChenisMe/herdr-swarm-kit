# herdr-swarm-kit

[English](README.md) | **繁體中文**

在 [Herdr](https://herdr.dev/) 上組一支跨三家的 agent 團隊的工具包：看板工具（`swarm/swarm`）、團隊規則、四個角色檔，加上一個看板面板 Mod。Claude Code、Codex、Antigravity 各自用自己的命令列工具，在同一塊看板上派工、回報、退件。

在 herdr-core（`hc`）上做的跨三家 swarm：Claude Code、Codex、Antigravity 在同一塊看板上分工，做一款原創線上遊戲的初版（`GAME.md`，畫風照 `style/reference.png`：用 `style/reference-prompt.md` 的提示詞自己產一張參考截圖，不進 git；`style/` 另有兩張照它畫的原創樣張）。做法參考 Antigravity 內建的 swarm 模式（一個不做事的隊長、共用看板、`@名字` 叫醒、驗收員），但每個隊員都是各家自己的命令列工具。

## 分工

- **團長**（Claude Code）：寫規格、分工、驗收，不寫程式
- **工匠**（Claude Code）：寫遊戲和伺服器
- **畫師**（Codex）：畫全部的圖
- **斥候**（Antigravity）：寫地圖和怪物資料，開兩個瀏覽器視窗實際玩過才驗收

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
| 加隊員／移除 | `swarm add`（`hc run --bg`）／`swarm kill`。`swarm add --model <名稱>` 讓那個隊員用那一家的某個模型（Claude Code：`opus`、`sonnet`、`haiku`），輕的工作可以交給小一點的模型 |
| 看板畫面 | Herdr 的 mod `swarm/herdr-mod/swarm-board`：版面照 Antigravity 的 swarm 畫面（總覽、看板、成員、蜂巢關係圖和重播）；不裝 mod 也可以在任何終端機跑 `swarm watch` |

## 怎麼開團

```sh
git clone https://github.com/MomoChenisMe/herdr-swarm-kit.git ~/Documents/GitHub/herdr-swarm-kit
```

1. 照 `style/reference-prompt.md` 的提示詞產一張參考截圖，存成 `style/reference.png`。
2. 在 Herdr 裡這個資料夾開一個 Claude Code，跟它說目標。它讀 `CLAUDE.md` 就知道自己是團長。
3. 團長 `swarm init`、`swarm add` 三個隊員，隊員出現在團長底下。
4. 側欄出現「等你處理」時，是某個隊員要你同意（第一次進資料夾、第一次用看板指令）。

## 各家在 hc 裡要注意的（2026-12-04 實測）

- **Claude Code**：新資料夾先問要不要信任，預設選項是「No, exit」。`--allowedTools` 會把後面的字都當成工具名，提示詞要放在它前面。
- **Codex**：要用 `codex --no-daemon -s workspace-write -c sandbox_workspace_write.network_access=true`。預設沙盒連不到 hc，`hc send` 失敗（`unavailable`），而且它可能不顯示錯誤就回「ok」。信任資料夾的畫面不回報狀態，`swarm status` 和 `swarm watch` 會直接看畫面，標成卡住。
- **Antigravity**（`agy -i`）：信任資料夾、執行看板指令都會先問（選 2「這次對話都允許 `./swarm/swarm`」就不再問）；它工作中收到的訊息會排進佇列，做完手上的才處理，看板上會標「排隊中」。

## 看板畫面

<p>
  <img src="docs/swarm-board.png" width="32%" alt="一場跑完的關係圖：團長在中間，三個隊員的外框都變成整圈綠">
  <img src="docs/swarm-board-replay.png" width="32%" alt="重播到第 19 則：團長的訊息沿著線飛向畫師">
  <img src="docs/swarm-board-empty.png" width="32%" alt="開團前：虛線的空位">
</p>

左：一場跑完（彩排，48 則貼文）。中：重播到第 19 則，團長退回畫師的圖，訊息正飛過去。右：開團前。

```sh
herdr-app check swarm/herdr-mod/swarm-board      # 只檢查，不安裝
cp -R swarm/herdr-mod/swarm-board ~/.config/herdr-app/mods/   # 安裝（會改到你的 Herdr，先確定）
```

第一次裝好，Herdr 照 `mod.json` 把它放在視窗最右邊一欄（寬 480）。想讓它跟 Files、Changes 一樣待在對話右邊的側欄：複製一份版面（`herdr-app do layout.clone '{"name":"main","as":"swarm"}'`），在 `~/.config/herdr-app/layouts/swarm.json` 的 `panel` 把 `hidden` 改成 `false`，`panel-body` 的 `children` 最前面加一個 block，`active` 設成它：

```json
{ "id": "swarm", "type": "block", "content": { "mod": "swarm-board", "props": { "bare": true } } }
```

只想在團長旁邊開一格：`herdr-app do pane.split '{"direction":"right","mod":"swarm-board"}'`。資料夾不在 `~/Documents/GitHub/herdr-swarm-kit` 時，props 加 `"swarm":"<這個資料夾>/swarm/swarm"`。

面板有四頁，版面照 Antigravity 的 swarm 畫面：

- **關係圖**：團長在中間的六角格，隊員圍在旁邊；開團前是虛線的空位。外框照任務進度一圈圈變綠，整圈綠是交代的都做完了；有人貼文時，一個寄件人顏色的點沿著線飛到被點名的人，藍框和箭頭留一下；橘色虛線是在等你同意。下面是最近三則對話。
- **時間軸**：整場的每則貼文排成一條，顏色是發文的那一家（團長的高一點，`[done]` 是綠色最高），點一下跳到那一則；▶ 從第一則開始重播，「點名」切換成誰叫了誰幾次。
- **總覽**：貼文數、任務、歷時、各隊員進度。**看板**：全部貼文。**成員**：各家、指定的模型和狀態，點一下切到它的終端機。
- 有隊員在等你同意時，最上面出現一條「○○在等你同意　切過去 →」，點了直接切到它的終端機。

任務的算法：團長點名一個隊員的貼文算一件任務，那個隊員之後貼的 `[done]` 把之前的任務都算完成；團長收團的 `[done]` 把還沒算完成的都算完成（隊員回覆小修正常常不加 `[done]`）。收團的貼文會告訴每個隊員停下來、不用回覆，看板就停在這一則。

看板每寫入一次面板就重畫，不只是有新貼文的時候：`swarm init` 團長就出現，`swarm add` 隊員就出現，`swarm reset` 馬上清空。

### 不裝 mod

```sh
./swarm/swarm watch        # 在 Herdr 開一個分頁跑它：看板或隊員一有變化就重畫，Ctrl-C 離開
```

## 授權

[MIT](LICENSE)
