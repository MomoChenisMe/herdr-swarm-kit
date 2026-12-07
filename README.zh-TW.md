# herdr-swarm-kit

[English](README.md) | **繁體中文**

在 [Herdr](https://herdr.dev/) 上組一支跨三家的 agent 團隊的工具包：看板工具（`swarm/swarm`）、團隊規則、角色檔、一張「誰適合做什麼」的模型表，加上一個看板面板 Mod。Claude Code、Codex、Antigravity 各自用自己的命令列工具，在同一塊看板上派工、回報、退件。

做法參考 Antigravity 內建的 swarm 模式（一個不動手的帶頭的人、共用看板、`@名字` 叫醒、只檢查的成員），但每個成員都是各家自己的命令列工具，全部跑在 herdr-core（`hc`）上。團隊照真的團隊取名：你是老闆，帶頭的是 PM，成員是工程師、遊戲企劃、美術設計師和 QA 測試。範例任務 `GAME.md` 是做一款原創黑暗奇幻動作 RPG 的初版，在瀏覽器裡玩；畫風照你自己放進 `style/` 的三張參考圖：它們不進 git，`style/reference-prompt.md` 有產圖用的提示詞。

## 職位

要開哪些人、各用哪個模型由 PM 決定，照 `swarm/MODELS.md`：程式交給 Claude 的成員，Codex 只產圖，Antigravity 只做實機測試。

| 職位 | `--role` | 建議 | 做什麼 |
|---|---|---|---|
| **PM** | `pm` | Claude Code・Fable 5.2 | 規劃、分工、驗收，不寫程式 |
| **資深工程師** | `senior` | Claude Code・Opus 5.5 | 遊戲核心，把大家的東西接起來 |
| **工程師** | `engineer` | Claude Code・Sonnet 5.5 | 介面 |
| **遊戲企劃** | `designer` | Claude Code・Haiku 5.5 | 數值、文字、關卡配置，寫成資料 |
| **美術設計師** | `artist` | Codex・GPT-6.1 Sol | 只產圖 |
| **QA 測試** | `qa` | Antigravity・Gemini 4 Neon | 在瀏覽器實際玩過再回報，不改別人的檔 |

不一定每個職位都要開：小案子一個工程師就夠。

## 需要

- [herdr-core](https://herdr.dev/core/)（`hc`，這裡用 0.1.23 測過）
- Python 3（只用標準函式庫）
- 三家的命令列工具，都要先登入：Claude Code、Codex、Antigravity（`agy`）
- 遊戲本身只要 Node.js 送檔案給瀏覽器，不裝套件

## 零件

| swarm 的東西 | 這裡怎麼做 |
|---|---|
| 共用看板 | herdr-core 的共用文件 `swarm-board`（`doc.get`／`doc.set`，經 `hc connect`）。寫入要帶讀到的版本，兩個人同時寫，後寫的會被擋下、重讀再寫，不會互蓋 |
| `@名字` 叫醒 | `swarm post` 把貼文用 `hc send` 打進被點名的人的終端機 |
| 等有人貼文 | `swarm wait`：訂閱 `hc events --doc swarm-board` |
| 誰在忙、誰在等 | 各家自己回報的狀態（OSC 7501），`swarm status` 和 Herdr 側欄 |
| 加成員／移除 | `swarm add`（`hc run --bg`）／`swarm kill`。`swarm add --model <名稱>` 讓那個成員用那一家的某個模型（Claude Code：`opus`、`sonnet`、`haiku`），每件事交給適合的模型；哪個適合什麼寫在 `swarm/MODELS.md`，附來源 |
| 看板畫面 | Herdr 的 mod `swarm/herdr-mod/swarm-board`：版面照 Antigravity 的 swarm 畫面（總覽、看板、成員、蜂巢關係圖和重播）；不裝 mod 也可以在任何終端機跑 `swarm watch` |

## 怎麼開工

```sh
git clone https://github.com/MomoChenisMe/herdr-swarm-kit.git ~/Documents/GitHub/herdr-swarm-kit
```

1. 照 `style/reference-prompt.md` 的提示詞產三張畫風參考圖，放進 `style/`。三家的命令列工具先各自在這個資料夾開一次、按下信任，中途才不會卡在那裡。
2. 在 Herdr 裡這個資料夾開一個 Claude Code（用你要給 PM 的模型），跟它說目標。它讀 `CLAUDE.md` 就知道自己是 PM。
3. PM `swarm init`、決定要哪些人、一個一個 `swarm add`，成員出現在 PM 底下。
4. 側欄出現「等你處理」時，是某個成員要你同意（例如 Antigravity 第一次用看板指令之前）。

## 各家在 hc 裡要注意的（2026-12-04 實測）

- **Claude Code**：新資料夾先問要不要信任，預設選項是「No, exit」。`--allowedTools` 會把後面的字都當成工具名，提示詞要放在它前面。
- **Codex**：要用 `codex --no-daemon -s workspace-write -c sandbox_workspace_write.network_access=true`。預設沙盒連不到 hc，`hc send` 失敗（`unavailable`），而且它可能不顯示錯誤就回「ok」。信任資料夾的畫面不回報狀態，`swarm status` 和 `swarm watch` 會直接看畫面，標成卡住。
- **Antigravity**（`agy -i`）：信任資料夾、執行看板指令都會先問（選 2「這次對話都允許 `./swarm/swarm`」就不再問）；它工作中收到的訊息會排進佇列，做完手上的才處理，看板上會標「排隊中」。

## 看板畫面

<p>
  <img src="docs/swarm-board.png" width="32%" alt="一場跑完的關係圖：團長在中間，三個隊員的外框都變成整圈綠">
  <img src="docs/swarm-board-replay.png" width="32%" alt="重播到第 19 則：團長的訊息沿著線飛向畫師">
  <img src="docs/swarm-board-empty.png" width="32%" alt="開工前：虛線的空位">
</p>

左：一場跑完（彩排，48 則貼文）。中：重播到第 19 則，帶頭的退回美術的圖，訊息正飛過去。右：開工前。這三張是職位改名之前截的（帶頭的叫團長，成員叫工匠、畫師、斥候），下一場跑完會換掉。

```sh
herdr-app check swarm/herdr-mod/swarm-board      # 只檢查，不安裝
cp -R swarm/herdr-mod/swarm-board ~/.config/herdr-app/mods/   # 安裝（會改到你的 Herdr，先確定）
```

第一次裝好，Herdr 照 `mod.json` 把它放在視窗最右邊一欄（寬 480）。想讓它跟 Files、Changes 一樣待在對話右邊的側欄：複製一份版面（`herdr-app do layout.clone '{"name":"main","as":"swarm"}'`），在 `~/.config/herdr-app/layouts/swarm.json` 的 `panel` 把 `hidden` 改成 `false`，`panel-body` 的 `children` 最前面加一個 block，`active` 設成它：

```json
{ "id": "swarm", "type": "block", "content": { "mod": "swarm-board", "props": { "bare": true } } }
```

只想在 PM 旁邊開一格：`herdr-app do pane.split '{"direction":"right","mod":"swarm-board"}'`。資料夾不在 `~/Documents/GitHub/herdr-swarm-kit` 時，props 加 `"swarm":"<這個資料夾>/swarm/swarm"`。

面板有四頁，版面照 Antigravity 的 swarm 畫面：

- **關係圖**：PM 在中間的六角格，成員圍在旁邊（最多六個），每一格寫著它的模型；開工前是虛線的空位。外框照任務進度一圈圈變綠，整圈綠是交代的都做完了；有人貼文時，一個寄件人顏色的點沿著線飛到被點名的人，藍框和箭頭留一下；橘色虛線是在等你同意。下面是最近三則對話。
- **時間軸**：整場的每則貼文排成一條，顏色是發文的那一家（PM 的高一點，`[done]` 是綠色最高），點一下跳到那一則；▶ 從第一則開始重播，「點名」切換成誰叫了誰幾次。
- **總覽**：貼文數、任務、歷時、各成員進度。**看板**：全部貼文。**成員**：各家、指定的模型和狀態，點一下切到它的終端機。
- 有成員在等你同意時，最上面出現一條「○○在等你同意　切過去 →」，點了直接切到它的終端機。

任務的算法：PM 點名一個成員的貼文算一件任務，那個成員之後貼的 `[done]` 把之前的任務都算完成；PM 收工的 `[done]` 把還沒算完成的都算完成（成員回覆小修正常常不加 `[done]`）。收工的貼文會告訴每個成員停下來、不用回覆，看板就停在這一則。

看板每寫入一次面板就重畫，不只是有新貼文的時候：`swarm init` PM 就出現，`swarm add` 成員就出現，`swarm reset` 馬上清空。

### 不裝 mod

```sh
./swarm/swarm watch        # 在 Herdr 開一個分頁跑它：看板或成員一有變化就重畫，Ctrl-C 離開
```

## 授權

[MIT](LICENSE)
