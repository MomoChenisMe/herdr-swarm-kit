# 誰適合做什麼（PM 分工時看這張）

原則：**每個模型做它擅長的事，額度緊的留給只有它能做的事。**

| 工具 | `--agent` | `--model` | 官方說它適合 | 在這個團隊裡 |
|---|---|---|---|---|
| Claude Code | `claude` | `fable`（Fable 5.2） | 最高能力；跑好幾小時的 agent、多步驟的研究和分析 | 只給 PM：規劃、分工、判斷、驗收 |
| Claude Code | `claude` | `opus`（Opus 5.5） | 複雜的 agentic coding：長時間自主寫程式、大型重構、複雜的系統工程 | 難的、量大的程式都給它 |
| Claude Code | `claude` | `sonnet`（Sonnet 5.5） | 日常寫程式、資料分析、內容製作，速度和能力兼顧 | 一般的程式和介面 |
| Claude Code | `claude` | `haiku`（Haiku 5.5） | 最低的延遲和價格；大量、直接的工作，subagent 工作 | 量大但單純的：資料表、文字、檢查腳本 |
| Codex | `codex` | 預設（GPT-6.1 Sol） | agentic coding、操作電腦、讀文件 | **只產圖**（Codex 內建產圖工具），額度留給圖 |
| Antigravity | `agy` | 預設（Gemini 4 Neon） | 內建瀏覽器：實際操作網頁、看 console 和 network 錯誤、截圖、量效能、錄影 | **只做實機測試**，額度留給測試 |

- Claude 這邊的額度最寬，**程式一律交給 Claude 的成員**；Codex 和 Antigravity 的額度比較緊，不要叫它們寫程式或做別人也能做的事。
- Claude 要開幾個人看工作量：小案子一個 `opus` 就夠；程式分得開（例如核心和介面）再加一個 `sonnet`；有大量資料或文字再加一個 `haiku`。每多一個人就多一份溝通，不要為了湊人數而加。
- `--model` 填的是那一家自己的模型名稱；不填就用那一家的預設。

來源（2026-12-07 讀）：

- Claude：<https://platform.claude.com/docs/en/about-claude/models/choosing-a-model>
- GPT-6.1 Sol：<https://openai.com/index/introducing-gpt-6-1-sol/>（這一頁沒有提產圖；產圖是 Codex 工具的功能）
- Antigravity CLI：<https://antigravity.google/docs/features?tab=cli>
