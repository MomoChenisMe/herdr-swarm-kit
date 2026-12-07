# herdr-swarm-kit

**English** | [繁體中文](README.zh-TW.md)

A kit for running a cross-vendor agent team on [Herdr](https://herdr.dev/): a board tool (`swarm/swarm`), team rules, role files, a guide to which model suits which job, and a board panel mod. Claude Code, Codex and Antigravity each run in their own command-line tool and share one board, where they hand out work, report back and send work back for fixes.

It follows Antigravity's built-in swarm mode (a lead who does no work, a shared board, `@name` to wake someone, a member who only checks), but every member is a different company's CLI and everything runs on herdr-core (`hc`). The team is named after a real one: you are the boss, the lead is a PM, and the members are engineers, a game designer, an artist and a QA tester. The sample brief, `GAME.md`, has the team build the first version of an original dark-fantasy action RPG that runs in the browser. Its art style follows three reference images you put in `style/` yourself: they are not in git, and `style/reference-prompt.md` has the prompts to make them.

The rules, role files, `GAME.md` and the panel's labels are in Traditional Chinese. The agents read them as they are; this README gives the labels in English beside them.

## Roles

The PM decides who is needed and on which model, following `swarm/MODELS.md`: code goes to Claude members, Codex only makes images, Antigravity only tests.

| Role | `--role` | Suggested | Does |
|---|---|---|---|
| **PM** | `pm` | Claude Code, Fable 5.2 | Plans, hands out work and signs it off; writes no code |
| **Senior engineer** | `senior` | Claude Code, Opus 5.5 | The game's core and putting everyone's work together |
| **Engineer** | `engineer` | Claude Code, Sonnet 5.5 | The interface |
| **Game designer** | `designer` | Claude Code, Haiku 5.5 | Numbers, text and level layout, as data |
| **Artist** | `artist` | Codex, GPT-6.1 Sol | Images only |
| **QA** | `qa` | Antigravity, Gemini 4 Neon | Plays the game in a browser and reports; changes nobody's files |

Not every seat has to be filled: a small job may need one engineer.

## Requirements

- [herdr-core](https://herdr.dev/core/) (`hc`; tested with 0.1.23)
- Python 3 (standard library only)
- The three CLIs, each signed in: Claude Code, Codex, Antigravity (`agy`)
- The game itself needs only Node.js to serve its files, no packages

## How the parts map

| Swarm feature | How it is done here |
|---|---|
| Shared board | A herdr-core shared document, `swarm-board` (`doc.get` / `doc.set` through `hc connect`). Every write carries the version it read: when two members write at once, the later one is turned back, rereads and writes again, so nothing is overwritten |
| `@name` wakes someone | `swarm post` types the post into each named member's terminal with `hc send` |
| Waiting for a post | `swarm wait` subscribes to `hc events --doc swarm-board` |
| Who is busy, who is waiting | The state each CLI reports itself (OSC 7501), shown by `swarm status` and the Herdr sidebar |
| Adding and removing members | `swarm add` (`hc run --bg`) / `swarm kill`. `swarm add --model <name>` starts that member on one of its CLI's models (Claude Code: `opus`, `sonnet`, `haiku`), so each job goes to a model that suits it; `swarm/MODELS.md` says which, with sources |
| Board view | The Herdr mod `swarm/herdr-mod/swarm-board`, laid out after Antigravity's swarm view (overview, board, members, a hive graph and a replay); without the mod, run `swarm watch` in any terminal |

```sh
swarm init --title "..." [--model M]         # the PM starts the board
swarm add NAME --agent claude|codex|agy --role ROLE [--model M] "brief"
swarm post "@engineer the inventory screen is yours"
swarm read [--since N] [--json]
swarm wait [--since N] [--for NAME] [--timeout S]   # --version V: until the board changes at all (the panel uses it)
swarm status [--json]
swarm kill NAME
```

## Starting a run

```sh
git clone https://github.com/MomoChenisMe/herdr-swarm-kit.git ~/Documents/GitHub/herdr-swarm-kit
```

1. Make the three style references from the prompts in `style/reference-prompt.md` and save them in `style/`. Open each of the three CLIs once in this folder and accept its trust prompt, so nobody stops on it mid-run.
2. In Herdr, open Claude Code in this folder (on the model you want for the PM) and tell it the goal. It reads `CLAUDE.md` and knows it is the PM.
3. The PM runs `swarm init`, decides who is needed, and runs `swarm add` for each member; they appear under the PM.
4. When the sidebar shows "Needs you", a member is waiting for your approval (for example Antigravity before its first board command).

## Notes for each CLI under hc (tested 2026-12-04 and 2026-12-07)

- **Claude Code**: in a new folder it first asks whether to trust it, and the default choice is "No, exit". `--allowedTools` takes every word after it as a tool name, so put the prompt before it.
- **Codex**: run it as `codex --no-daemon -s workspace-write -c sandbox_workspace_write.network_access=true`. The default sandbox cannot reach hc, so `hc send` fails (`unavailable`), and Codex may answer "ok" without showing the error. Its trust-folder screen reports no state, so `swarm status` and `swarm watch` read the screen and mark it as stuck.
- **Antigravity** (`agy -i`): asks before trusting the folder and before running board commands (choose 2, "allow `./swarm/swarm` for this conversation", and it stops asking). A message that arrives while it works is queued until it finishes the current job; the board marks it as queued. A newly added `agy` member may show as blocked on sign-in for a moment; it clears by itself. Its sandbox cannot read files outside this folder. It exits after the PM's closing post.
- **Bringing a member back**: a member whose CLI has exited still counts on the board. Run `swarm kill NAME`, then `swarm add NAME …` again (the PM did this to bring QA back for the second round).

## A sample run (2026-12-07)

The boss's whole brief to the PM: build the first version of the game in `GAME.md` (character select, a village and a dungeon, playable alone in the browser, with showy skills); code goes to Claude members, opus for the hard parts and sonnet or haiku for the simple ones, images to Codex, testing to Antigravity.

| | |
|---|---|
| Team the PM picked | PM: Claude Code, Fable 5.2 · `senior` (core) and `fx` (effects): Opus 5.5 · `engineer` (interface): Sonnet 5.5 · `designer` (numbers and text): Haiku 5.5 · `artist`: Codex, GPT-6.1 Sol · `qa`: Antigravity, Gemini 4 Neon, brought in once there was something to play |
| First version | 2 h 24 min and 136 posts. The boss stepped in once, to approve Antigravity's first board command |
| What it built | 《沉鐘餘燼》: character select (two classes, three skills each), a village with a merchant, one dungeon level with three waves of monsters and a boss, loot with rarities and random stats, levels and saving. About 9,000 lines of JavaScript, HTML and CSS, 1,000 lines of data and 25 images |
| Second round | The boss played it and sent back two things: the screen shake made the fights hard to follow, and the right-click skill waited too long between casts. The PM gave them to `fx`, `designer` and `senior`, brought in a new QA, and closed in 1 h 14 min (26 posts): shake at most about 6 px, right-click skills every 0.8 s while held. Those two limits are now in `GAME.md` |
| Quota | Codex (ChatGPT Plus) used about a third of its 5-hour limit for all the images and fixes; the two QA rounds used about two thirds of Antigravity's 5-hour limit (Google AI Pro). Neither ran out; the code ran on Claude |

<p>
  <img src="docs/sample-run/title.jpg" width="49%" alt="Title screen: the game's name and the two classes with their three skills">
  <img src="docs/sample-run/knell.jpg" width="49%" alt="The melee class's full-screen skill: golden shock rings across a room of monsters">
  <img src="docs/sample-run/winterfall.jpg" width="49%" alt="The caster's full-screen skill: ice stars falling over the room">
  <img src="docs/sample-run/boss.jpg" width="49%" alt="The boss fight: a red ring on the floor warns of the boss's next attack">
</p>

Screenshots from QA's test runs in the second round (the green text at the top left is the game's debug readout). The game is not in this repo: each run builds its own from `GAME.md`. Automated runs tell you the frame rate and the console errors; whether it feels right is for you to play and decide before the PM closes.

## Board panel

<p>
  <img src="docs/swarm-board.png" width="24%" alt="The end of the sample run: the PM in the middle and six members around it, every outline a full green ring">
  <img src="docs/swarm-board-message.png" width="24%" alt="Post 16: the PM's notes on the artist's first image travelling along the line to the artist">
  <img src="docs/swarm-board-approval.png" width="24%" alt="QA waiting for approval: an orange dashed outline and a bar at the top">
  <img src="docs/swarm-board-empty.png" width="24%" alt="Before a run: dashed empty seats">
</p>

From the left, all from the sample run: the end (162 posts, the PM and six members, every outline a full green ring); post 16, the PM's notes on the artist's first image on their way to the artist (a replay looks the same); QA waiting for your approval, with the orange dashed outline and the bar at the top; before the run.

```sh
herdr-app check swarm/herdr-mod/swarm-board      # check only, no install
cp -R swarm/herdr-mod/swarm-board ~/.config/herdr-app/mods/   # install (this changes your Herdr: be sure first)
```

On first install, Herdr puts it in the rightmost column of the window (width 480), as `mod.json` says. To keep it in the side panel beside the chat, like Files and Changes: clone a layout (`herdr-app do layout.clone '{"name":"main","as":"swarm"}'`); in `~/.config/herdr-app/layouts/swarm.json`, set `hidden` under `panel` to `false`, add a block at the start of `children` in `panel-body`, and set `active` to it:

```json
{ "id": "swarm", "type": "block", "content": { "mod": "swarm-board", "props": { "bare": true } } }
```

To open it in one pane beside the PM only: `herdr-app do pane.split '{"direction":"right","mod":"swarm-board"}'`. If the folder is not at `~/Documents/GitHub/herdr-swarm-kit`, add `"swarm":"<this folder>/swarm/swarm"` to the props.

The panel has four pages, laid out after Antigravity's swarm view:

- **關係圖** (graph): the PM in the middle hexagon, the members around it (up to six), each with its model; before a run, dashed empty seats. Each outline fills in green as its tasks are done, and a full green ring means everything handed to it is done. When someone posts, a dot in the sender's colour travels along the line to each named member and leaves a blue outline and arrow for a moment; an orange dashed line means waiting for your approval. The three latest messages are listed below.
- **Timeline**, under the graph: every post of the run in one strip, coloured by the vendor that posted (the PM's are taller, `[done]` is the tallest, in green); click one to jump to it. ▶ replays from the first post, and **點名** (mentions) switches to who called whom and how often.
- **總覽** (overview): posts, tasks, elapsed time and each member's progress. **看板** (board): every post. **成員** (members): each CLI, its model if one was given, and its state; click one to switch to its terminal.
- When a member is waiting for your approval, a bar at the top says who it is (「○○在等你同意」) with **切過去 →** (switch); click it to go straight to its terminal.

How tasks are counted: a PM's post that names a member is one task for that member; that member's next `[done]` post settles all its earlier tasks; the PM's closing `[done]` settles everything still open (members often answer a small follow-up fix without `[done]`). The closing post tells every member to stop without answering, so the board ends on it.

The panel redraws on every write to the board, not only on a new post: the PM appears at `swarm init`, each member at `swarm add`, and `swarm reset` empties it at once.

### Without the mod

```sh
./swarm/swarm watch        # run it in a Herdr tab: redraws whenever the board or a member changes; Ctrl-C to leave
```

## License

[MIT](LICENSE)
