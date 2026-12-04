// Swarm board: the cross-company swarm's message board, live.
// The board is an hc shared document; this panel reads it through the `swarm` tool
// and sleeps in `swarm wait` until somebody posts, so it costs nothing while quiet.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec, home, terminals, theme, run } from "herdr";

const swarmPath = () => localStorage.getItem("swarm") ?? `${home()}/Documents/GitHub/swarm-quest/swarm/swarm`;
const VENDOR = { claude: "#D97757", codex: "#10A37F", agy: "#4285F4" };
const VENDOR_NAME = { claude: "Claude Code", codex: "Codex", agy: "Antigravity" };
const STATE = { working: "工作中", blocked: "等你處理", done: "完成", idle: "待命", killed: "離隊", gone: "不在", live: "在線" };
const DELIVERY = { queued: "排隊中", blocked: "對方卡住", failed: "沒送到" };

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

export default class SwarmBoard extends View {
  init(_props, cx) {
    this.board = null;
    this.error = null;
    cx.spawn(async (cx) => {
      for (;;) {
        let seq = 0;
        try {
          const r = await exec(swarmPath(), ["read", "--json"], { timeout: 30000 });
          if (r.code === 0) {
            this.board = JSON.parse(r.stdout);
            this.error = null;
            const posts = this.board.posts ?? [];
            seq = posts.length ? posts[posts.length - 1].seq : 0;
          } else {
            this.error = (r.stderr || r.stdout).trim().slice(0, 300);
          }
        } catch (e) {
          this.error = String(e).slice(0, 300);
        }
        cx.notify();
        if (this.error) {
          await cx.sleep(5000);
          continue;
        }
        try {
          // Returns as soon as a newer post lands (hc events on the board), or after 290 s.
          await exec(swarmPath(), ["wait", "--since", String(seq), "--timeout", "290"], { timeout: 300000 });
        } catch {
          await cx.sleep(3000);
        }
      }
    });
    // Member states come live from Herdr; redraw now and then for the clock.
    cx.timer.every(15000, (cx) => cx.notify());
  }

  member(t, name, m, live) {
    const term = m.terminal ? live.get(m.terminal) : null;
    const state = m.state === "killed" ? "killed" : term ? (term.status || term.state) : m.terminal ? "gone" : "live";
    const color = t[state] ?? t.dim;
    const pic = icon(term?.program, 14, t.foreground);
    return h_flex()
      .id(`m-${name}`)
      .h(26)
      .px(8)
      .gap(6)
      .items_center()
      .rounded(7)
      .bg(t.raised)
      .border_1()
      .border_color(t.border)
      .when(!!m.terminal, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)))
      .on_click(() => m.terminal && run("terminal.peek", { terminal: m.terminal }))
      .child(div().w(7).h(7).rounded(4).flex_none().bg(color))
      .when(!!pic, (el) => el.child(pic))
      .child(div().text_size(12.5).font_semibold().text_color(VENDOR[m.agent] ?? t.foreground).child(name))
      .child(div().text_size(11).text_color(t.dim).child(STATE[state] ?? state));
  }

  post(t, p, members) {
    const from = members[p.from];
    const fromColor = VENDOR[from?.agent] ?? t.accent;
    const to = (p.to ?? []).map((n) => "@" + n).join(" ") || "大家";
    const trouble = Object.entries(p.delivery ?? {}).filter(([, s]) => DELIVERY[s]);
    return v_flex()
      .id(`p-${p.seq}`)
      .w_full()
      .p(10)
      .gap(5)
      .rounded(9)
      .bg(p.done ? t.selected : t.background)
      .border_1()
      .border_color(p.done ? t.done : t.border)
      .child(h_flex()
        .gap(6)
        .items_center()
        .text_size(11.5)
        .child(div().text_color(t.dim).child(`#${p.seq}`))
        .child(div().font_semibold().text_color(fromColor).child(p.from))
        .child(div().text_color(t.dim).child("→"))
        .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(to))
        .when(!!p.done, (el) => el.child(div().px(5).rounded(4).bg(t.done).text_color(t.background).text_size(10.5).child("完成")))
        .child(div().text_color(t.dim).child((p.at ?? "").slice(11, 16))))
      .child(div().text_size(12.8).line_height(19).text_color(t.foreground).child(p.text.replace(/^(@[a-z0-9_-]+\s*)+/, "")))
      .when(trouble.length > 0, (el) => el.child(div().text_size(11).text_color(t.blocked)
        .child(trouble.map(([n, s]) => `${n}：${DELIVERY[s]}`).join("　"))));
  }

  render() {
    const t = theme();
    const b = this.board;
    const live = new Map(terminals().map((x) => [x.address, x]));
    const members = b?.members ?? {};
    const posts = [...(b?.posts ?? [])].reverse(); // newest first: always in view
    const header = v_flex()
      .px(12)
      .pt(12)
      .pb(10)
      .gap(8)
      .border_b(1)
      .border_color(t.border)
      .child(h_flex().gap(8).items_center()
        .child(div().text_size(11).font_semibold().text_color(t.dim).child("SWARM 看板"))
        .child(div().flex_1().min_w(0).truncate().text_size(13.5).font_semibold().text_color(t.foreground).child(b?.title || "還沒有看板")))
      .child(h_flex().gap(6).flex_wrap().children(Object.entries(members).map(([n, m]) => this.member(t, n, m, live))));
    const body = this.error
      ? div().p(12).text_size(12).text_color(t.blocked).child(`讀不到看板：${this.error}`)
      : posts.length === 0
        ? div().p(12).text_size(12).text_color(t.dim).child("隊長用 swarm init 開看板，用 swarm add 加隊員。")
        : v_flex().id("posts").flex_1().min_h(0).p(10).gap(8).overflow_y_scrollbar().children(posts.map((p) => this.post(t, p, members)));
    return v_flex().size_full().bg(t.canvas).child(header).child(body);
  }
}
