// Swarm board: the cross-company swarm, live, in Herdr's right-hand panel.
// Laid out after Antigravity's swarm view (title and Live; overview, board, members and a
// hive graph with a replay bar), with a few things of its own: each hexagon's outline fills
// in green as that member's tasks are done, a dot in the sender's colour flies to whoever a
// new post names, the replay bar shows the whole run as a strip of posts you can click, and
// a banner says who is waiting for your approval and takes you there.
// The board is an hc shared document; the panel reads it through the `swarm` tool and
// sleeps in `swarm wait` until somebody posts, so it costs nothing while quiet.

import { View, div, image, svg, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex, Slider, SliderTrack, SliderIndicator, SliderThumb, SliderState } from "gpui-base";
import { exec, home, terminals, theme, run, props as hostProps } from "herdr";

const VENDOR = { claude: "#D97757", codex: "#10A37F", agy: "#4285F4" };
const VENDOR_NAME = { claude: "Claude Code", codex: "Codex", agy: "Antigravity" };
const PROGRAM = { claude: "claude", codex: "codex", agy: "antigravity" };
const LEAD = "pm";
const ROLE = { pm: "PM", senior: "資深工程師", engineer: "工程師", designer: "遊戲企劃", artist: "美術設計師", qa: "QA 測試" };
const ROLE_ORDER = ["senior", "engineer", "designer", "artist", "qa"];
const STATE = { working: "工作中", blocked: "等你處理", done: "完成", idle: "待命", killed: "離開", gone: "不在", live: "在線" };

const GREEN = "#5E8F3F", GREEN_FILL = "#EEF4E7";
const BLUE = "#3D7BD9";
const AMBER = "#D2961B", AMBER_FILL = "#FFF6E3";
const GREY = "#C8CDD4", LIVE = "#3FA34D";
const FLIGHT_MS = 900;    // a post's dot takes this long to reach the members it names
const FRESH_MS = 12000;   // how long the newest post's arrows stay up when live

// ---- hive geometry: flat-top hexagons sized to the panel, the PM in the middle ----

const HEX = [[0.25, 0], [0.75, 0], [1, 0.5], [0.75, 1], [0.25, 1], [0, 0.5]];

function geometry(width, count) {
  const gap = 8;
  const hw = Math.max(128, Math.min(196, Math.floor((width - 40 - gap * 4) / 2.5)));
  const hh = Math.round(hw * 0.866);
  const slots = [ // in the order of ROLE_ORDER, then by name
    [0, -(hh + gap)],
    [-(hw * 0.75 + gap), hh / 2 + gap / 2],
    [hw * 0.75 + gap, hh / 2 + gap / 2],
    [-(hw * 0.75 + gap), -(hh / 2 + gap / 2)],
    [hw * 0.75 + gap, -(hh / 2 + gap / 2)],
    [0, hh + gap],
  ];
  const used = [[0, 0], ...slots.slice(0, Math.min(count, slots.length))];
  const top = Math.min(...used.map(([, y]) => y)) - hh / 2;
  const bottom = Math.max(...used.map(([, y]) => y)) + hh / 2;
  const w = Math.round(hw * 2.5 + gap * 2 + 4);
  return { hw, hh, slots, w, h: Math.round(bottom - top + 4), cx: w / 2, cy: 2 - top };
}

const hexPoints = (w, h, inset) => HEX.map(([x, y]) => [inset + x * (w - 2 * inset), inset + y * (h - 2 * inset)]);

function hexPath(w, h, inset, stroke, dash) {
  let b = stroke ? PathBuilder.stroke(stroke) : PathBuilder.fill();
  if (dash) b = b.dash_array(dash);
  return b.add_polygon(hexPoints(w, h, inset), true).build();
}

// The outline from the top-left corner, clockwise, `part` (0..1) of the way round.
function hexArc(w, h, inset, stroke, part) {
  const pts = hexPoints(w, h, inset);
  const edges = Math.max(0, Math.min(1, part)) * 6;
  let b = PathBuilder.stroke(stroke).move_to(pts[0][0], pts[0][1]);
  for (let i = 0; i < 6 && i < edges; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % 6];
    const f = Math.min(1, edges - i);
    b = b.line_to(ax + (bx - ax) * f, ay + (by - ay) * f);
  }
  return b.build();
}

const paint = (path, color) => window.paint_path(path, Background.solid(color)).absolute().top(0).left(0).size_full();

// ---- board helpers ----

const clock = (at) => (at ?? "").slice(11, 16);
const ms = (at) => (at ? Date.parse(at) : NaN);
const strip = (text) => text.replace(/^(@[a-z0-9_-]+[\s,，、]*)+/, "");
const ease = (x) => 1 - Math.pow(1 - x, 3);
const closedRun = (posts) => posts.some((p) => p.from === LEAD && p.done);
const roleOf = (members, n) => ROLE[members[n]?.role ?? n] ?? n;
const named = (p, members) => (p.to?.length ? p.to : Object.keys(members).filter((n) => n !== p.from));

function span(a, b) {
  const s = Math.max(0, Math.round((b - a) / 1000));
  const m = Math.floor(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)} 小時 ${m % 60} 分` : `${m} 分 ${s % 60} 秒`;
}

function ordered(members) {
  const rank = (n) => { const i = ROLE_ORDER.indexOf(members[n]?.role ?? n); return i < 0 ? 99 : i; };
  return Object.keys(members).filter((n) => n !== LEAD).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

// Tasks: every post the PM addresses to a member (other than its closing post) is a
// task for them; a later [done] from that member settles every task it was given before,
// and the PM's own [done] closes the run and settles whatever is still open (members
// often answer a small fix without marking it [done]).
function progress(members, posts) {
  const p = {};
  for (const n of Object.keys(members)) p[n] = { given: 0, settled: 0, open: 0, posts: 0 };
  for (const post of posts) {
    if (p[post.from]) p[post.from].posts++;
    if (post.from === LEAD && post.done) {
      for (const n of Object.keys(p)) { p[n].settled += p[n].open; p[n].open = 0; }
    } else if (post.from === LEAD) {
      for (const n of post.to ?? []) if (p[n] && n !== LEAD) { p[n].given++; p[n].open++; }
    } else if (post.done && p[post.from]) {
      p[post.from].settled += p[post.from].open;
      p[post.from].open = 0;
    }
  }
  return p;
}

export default class SwarmBoard extends View {
  init(given, cx) {
    const props = { ...(hostProps() ?? {}), ...(given ?? {}) };
    this.swarm = props.swarm ?? `${home()}/Documents/GitHub/herdr-swarm-kit/swarm/swarm`;
    this.board = null;
    this.error = null;
    this.tab = props.tab ?? "graph";
    this.mode = "hive";      // hive | mentions
    this.cursor = Number.isInteger(props.cursor) ? props.cursor : null; // null = live, else how many posts are shown
    this.playing = false;
    this.pacing = "even";    // even | real
    this.speed = 1;
    this.icons = {};         // agent -> program icon, remembered from a live terminal
    this.slider = null;
    this.sliderMax = -1;
    this.width = 480;
    this.flight = null;      // {seq, start}: the post whose dot is in the air
    this.flying = false;

    cx.spawn(async (cx) => {
      let first = true;
      for (;;) {
        let version = -1;
        try {
          const r = await exec(this.swarm, ["read", "--json"], { timeout: 30000 });
          if (r.code === 0) {
            const before = this.board?.posts?.length ?? 0;
            this.board = JSON.parse(r.stdout);
            this.error = null;
            const posts = this.board.posts ?? [];
            version = this.board.version;
            this.syncSlider(posts.length);
            if (!first && this.cursor == null && posts.length > before) this.fly(posts[posts.length - 1], cx);
            first = false;
          } else {
            this.error = (r.stderr || r.stdout).trim().slice(0, 300);
          }
        } catch (e) {
          this.error = String(e).slice(0, 300);
        }
        cx.notify();
        if (this.error) { await cx.sleep(5000); continue; }
        try {
          // Any write, not only a new post: a reset, a member joining or leaving, a delivery mark.
          await exec(this.swarm, ["wait", "--version", String(version), "--timeout", "290"], { timeout: 300000 });
        } catch {
          await cx.sleep(3000);
        }
      }
    });

    // Replay clock.
    let wait = 0;
    cx.timer.every(100, (cx) => {
      if (!this.playing) return;
      const posts = this.board?.posts ?? [];
      const at = this.cursor ?? posts.length;
      if (at >= posts.length) { this.playing = false; this.cursor = null; this.slider?.set_value(posts.length); cx.notify(); return; }
      wait -= 100 * this.speed;
      if (wait > 0) return;
      this.cursor = at + 1;
      this.slider?.set_value(this.cursor);
      this.fly(posts[this.cursor - 1], cx);
      const gap = posts[this.cursor] && posts[this.cursor - 1] ? (ms(posts[this.cursor].at) - ms(posts[this.cursor - 1].at)) / 60 : 900;
      wait = this.pacing === "even" ? 1200 : Math.min(4000, Math.max(400, gap || 1200));
      cx.notify();
    });
    // Member states come live from Herdr; the clock and the waiting banner tick on this.
    cx.timer.every(1000, (cx) => cx.notify());
  }

  syncSlider(n) {
    if (n === this.sliderMax) return;
    this.sliderMax = n;
    this.slider = SliderState.new({ min: 0, max: Math.max(1, n), step: 1, value: this.cursor ?? n });
    this.slider.on("change", (v, cx) => {
      const k = Math.round(Number(v));
      this.cursor = k >= (this.board?.posts?.length ?? 0) ? null : k;
      this.playing = false;
      cx.notify();
    });
  }

  // Send a post's dot on its way; frames run only while one is in the air.
  fly(post, cx) {
    if (!post) return;
    this.flight = { seq: post.seq, start: Date.now() };
    if (this.flying) return;
    this.flying = true;
    cx.spawn(async (cx) => {
      while (this.flight && Date.now() - this.flight.start < FLIGHT_MS + 100) {
        await cx.sleep(33);
        cx.notify();
      }
      this.flying = false;
      cx.notify();
    });
  }

  seek(k, cx, fly) {
    const n = this.board?.posts?.length ?? 0;
    this.cursor = k >= n ? null : Math.max(0, k);
    this.playing = false;
    this.slider?.set_value(this.cursor ?? n);
    if (fly && this.cursor) this.fly(this.board.posts[this.cursor - 1], cx);
    cx.notify();
  }

  goTo(terminal) {
    if (!terminal) return;
    Promise.resolve(run("pane.focus", { terminal })).catch(() => run("terminal.peek", { terminal }));
  }

  // ---- pieces ----

  icon(agent, size) {
    const p = this.icons[agent];
    if (p?.icon) return p.tint ? svg(p.icon).size(size).flex_none().text_color(VENDOR[agent] ?? "#888") : image(p.icon).w(size).h(size).flex_none();
    if (PROGRAM[agent]) return image(`icons/${PROGRAM[agent]}.svg`).w(size).h(size).flex_none();
    return div().w(size).h(size).rounded(size / 2).flex_none().bg(VENDOR[agent] ?? "#999")
      .flex().items_center().justify_center().text_size(Math.round(size * 0.5)).font_semibold().text_color("#FFFFFF")
      .child((agent ?? "?").slice(0, 1).toUpperCase());
  }

  liveState(m, live) {
    if (!m) return "live";
    if (m.state === "killed") return "killed";
    const term = m.terminal ? live.get(m.terminal) : null;
    if (term?.program?.icon && !this.icons[m.agent]) this.icons[m.agent] = term.program;
    return term ? (term.status || term.state) : m.terminal ? "gone" : "live";
  }

  header(t, b) {
    const members = b?.members ?? {};
    const vendors = [...new Set(Object.values(members).map((m) => m.agent).filter(Boolean))];
    const count = Object.keys(members).length;
    return v_flex().px(18).pt(14).pb(6).gap(6)
      .child(h_flex().gap(8).items_center()
        .child(div().text_size(11.5).font_semibold().text_color(t.dim).child("SWARM"))
        .when(vendors.length > 0, (el) => el.child(h_flex().gap(3).items_center().children(vendors.map((a) => this.icon(a, 14)))))
        .when(count > 0, (el) => el.child(div().text_size(11.5).text_color(t.dim)
          .child(vendors.length > 1 ? `${vendors.length} 家 · ${count} 位成員` : `${count} 位成員`)))
        .child(div().flex_1())
        .child(this.liveBadge(t, "live-head")))
      .child(div().text_size(15.5).font_semibold().line_height("22px").text_color(t.foreground).child(b?.title || "Swarm"));
  }

  tabs(t, nPosts, nMembers) {
    const tab = (key, label, count) => {
      const on = this.tab === key;
      return h_flex().id(`tab-${key}`).gap(5).items_center().pb(8).cursor_pointer()
        .border_b(2).border_color(on ? t.foreground : t.surface ?? t.background)
        .on_click((_, cx) => { this.tab = key; cx.notify(); })
        .child(div().text_size(13.5).text_color(on ? t.foreground : t.muted).when(on, (el) => el.font_semibold()).child(label))
        .when(count != null, (el) => el.child(div().text_size(12.5).text_color(t.dim).child(String(count))));
    };
    return h_flex().gap(20).px(18).pt(4).border_b(1).border_color(t.border)
      .child(tab("overview", "總覽"))
      .child(tab("board", "看板", nPosts))
      .child(tab("members", "成員", nMembers))
      .child(tab("graph", "關係圖"));
  }

  liveBadge(t, id) {
    const live = this.cursor == null;
    return h_flex().id(id).gap(6).items_center().cursor_pointer()
      .on_click((_, cx) => this.seek(Infinity, cx))
      .child(div().w(7).h(7).rounded(4).bg(live ? LIVE : t.dim))
      .child(div().text_size(12.5).text_color(live ? t.foreground : t.muted).child(live ? "Live" : "回到 Live"));
  }

  // Who is waiting for you to approve something; a click takes you to their terminal.
  waiting(t, members, live) {
    if (this.cursor != null) return null;
    const who = Object.entries(members).filter(([, m]) => this.liveState(m, live) === "blocked");
    if (!who.length) return null;
    const on = Math.floor(Date.now() / 1000) % 2 === 0;
    return v_flex().gap(6).px(16).pt(10).children(who.map(([n, m]) =>
      h_flex().id(`wait-${n}`).gap(10).items_center().px(12).py(9).rounded(10).bg(AMBER_FILL).border_1().border_color(AMBER)
        .cursor_pointer().hover((s) => s.bg("#FFEFCC"))
        .on_click(() => this.goTo(m.terminal))
        .child(div().w(8).h(8).rounded(4).bg(AMBER).opacity(on ? 1 : 0.3))
        .child(this.icon(m.agent, 18))
        .child(div().flex_1().min_w(0).text_size(13).text_color(t.foreground).child(`${roleOf(members, n)}在等你同意`))
        .child(div().text_size(12.5).font_semibold().text_color(AMBER).child("切過去 →"))));
  }

  // ---- graph ----

  hexagon(g, key, x, y, look, part, body) {
    const W = g.hw, H = g.hh;
    return div().id(key).absolute().left(Math.round(x - W / 2)).top(Math.round(y - H / 2)).w(W).h(H)
      .child(paint(hexPath(W, H, 2, 0, null), look.fill))
      .when(!look.urgent, (el) => el.child(paint(hexPath(W, H, 2, look.width, look.dash), look.border)))
      .when(part > 0, (el) => el.child(paint(hexArc(W, H, 2.5, 5, part), GREEN)))
      .when(!!look.urgent, (el) => el.child(paint(hexPath(W, H, 2.5, 5, null), AMBER_FILL)).child(paint(hexPath(W, H, 2.5, 3, [8, 5]), AMBER)))
      .when(!!look.lit, (el) => el.child(paint(hexPath(W, H, 2, 3, null), BLUE)))
      .child(v_flex().absolute().top(0).left(0).size_full().items_center().justify_center().px(16).gap(3).children(body));
  }

  look(state, complete, lit) {
    let l = { fill: "#FFFFFF", border: GREY, width: 1.5 };
    if (state === "blocked") l = { fill: AMBER_FILL, border: AMBER, width: 2.5, dash: [7, 5], urgent: true }; // drawn over the progress
    else if (state === "killed" || state === "gone") l = { fill: "#F6F6F7", border: GREY, width: 1.5, dash: [4, 4] };
    else if (state === "working") l = { fill: "#F6F9FE", border: "#B7C9E6", width: 1.5 };
    else if (complete) l = { fill: GREEN_FILL, border: GREY, width: 1.5 };
    return { ...l, lit };
  }

  memberBody(t, members, n, pg, state) {
    const m = members[n];
    const dot = state === "blocked" ? AMBER : state === "working" ? LIVE : state === "killed" || state === "gone" ? GREY : "#9CC48A";
    return [
      div().text_size(14).font_semibold().text_color(t.foreground).child(roleOf(members, n)),
      div().h(2),
      div().relative().child(this.icon(m.agent, 28))
        .child(div().absolute().top(-2).right(-5).w(9).h(9).rounded(5).bg(dot).border_1().border_color("#FFFFFF")),
      div().text_size(11.5).text_color(t.muted).child(m.model ?? VENDOR_NAME[m.agent] ?? m.agent ?? ""),
      h_flex().gap(4).items_center()
        .child(div().text_size(11).text_color(state === "blocked" ? AMBER : t.dim).child(STATE[state] ?? state ?? ""))
        .when(!!pg?.given, (el) => el.child(div().text_size(11).text_color(t.dim).child(`· ${pg.settled}/${pg.given}`))),
    ];
  }

  ends(g, a, z) {
    const [x1, y1] = a, [x2, y2] = z;
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    const cut = g.hh * 0.31; // reaches into both hexes, so neighbours still show a clear arrow
    return { ax: x1 + ux * cut, ay: y1 + uy * cut, bx: x2 - ux * cut, by: y2 - uy * cut, ux, uy };
  }

  line(g, a, z, color, width, arrow, part = 1) {
    const e = this.ends(g, a, z);
    const bx = e.ax + (e.bx - e.ax) * part, by = e.ay + (e.by - e.ay) * part;
    const els = [paint(PathBuilder.stroke(width).move_to(e.ax, e.ay).line_to(bx, by).build(), color)];
    if (arrow) {
      const px = -e.uy, py = e.ux, h = 12, w = 6;
      els.push(paint(PathBuilder.fill().add_polygon([[bx, by], [bx - e.ux * h + px * w, by - e.uy * h + py * w], [bx - e.ux * h - px * w, by - e.uy * h - py * w]], true).build(), color));
    }
    return els;
  }

  graph(t, b, posts, live) {
    const members = b?.members ?? {};
    const names = ordered(members);
    const ghosts = Math.max(0, 3 - names.length); // empty seats until the usual three have joined
    const g = geometry(this.width, names.length + ghosts);
    const pos = { [LEAD]: [g.cx, g.cy] };
    names.slice(0, g.slots.length).forEach((n, i) => { pos[n] = [g.cx + g.slots[i][0], g.cy + g.slots[i][1]]; });
    const prog = progress(members, posts);
    const replay = this.cursor != null;
    const hive = this.mode === "hive";
    const last = posts[posts.length - 1];
    const now = Date.now();
    const flown = this.flight && last && this.flight.seq === last.seq ? Math.min(1, (now - this.flight.start) / FLIGHT_MS) : 1;
    const fresh = !!last && (replay || now - ms(last.at) < FRESH_MS || flown < 1);
    const to = last ? named(last, members).filter((n) => pos[n] && n !== last.from) : [];
    const lit = new Set(fresh && hive ? [last.from, ...(flown >= 1 ? to : [])] : []);
    const stateOf = (n) => (replay ? (prog[n]?.open > 0 ? "working" : "idle") : this.liveState(members[n], live));

    const edges = [];
    if (!hive) {
      const pairs = new Map();
      for (const p of posts) for (const n of named(p, members)) {
        if (!pos[p.from] || !pos[n] || n === p.from) continue;
        const k = [p.from, n].sort().join("|");
        pairs.set(k, (pairs.get(k) ?? 0) + 1);
      }
      for (const [k, c] of pairs) {
        const [a, z] = k.split("|");
        edges.push(...this.line(g, pos[a], pos[z], "#9AA4B2", 1 + Math.min(5, Math.log2(c + 1)), false));
        const mx = (pos[a][0] + pos[z][0]) / 2, my = (pos[a][1] + pos[z][1]) / 2;
        edges.push(div().absolute().left(Math.round(mx - 14)).top(Math.round(my - 10)).w(28).h(20).rounded(10).bg("#FFFFFF")
          .border_1().border_color("#9AA4B2").flex().items_center().justify_center()
          .text_size(11).text_color(t.foreground).child(String(c)));
      }
    } else if (fresh && pos[last.from]) {
      const color = VENDOR[members[last.from]?.agent] ?? BLUE;
      for (const n of to) {
        if (flown < 1) {
          const k = ease(flown);
          edges.push(...this.line(g, pos[last.from], pos[n], BLUE, 2.5, false, k));
          const e = this.ends(g, pos[last.from], pos[n]);
          const x = e.ax + (e.bx - e.ax) * k, y = e.ay + (e.by - e.ay) * k;
          edges.push(div().absolute().left(Math.round(x - 7)).top(Math.round(y - 7)).w(14).h(14).rounded(7)
            .bg(color).border_2().border_color("#FFFFFF").shadow_sm());
        } else {
          edges.push(...this.line(g, pos[last.from], pos[n], BLUE, 2.5, true));
        }
      }
    }

    const total = names.reduce((s, n) => s + (prog[n]?.given ?? 0), 0);
    const settled = names.reduce((s, n) => s + (prog[n]?.settled ?? 0), 0);
    const closed = closedRun(posts);
    const plain = { fill: "#FFFFFF", border: GREY, width: 1.5 };
    const hexes = [];
    const cap = members[LEAD];
    if (cap) {
      const look = !hive ? plain : this.look(closed ? "idle" : stateOf(LEAD), closed, lit.has(LEAD));
      hexes.push(this.hexagon(g, "hx-lead", g.cx, g.cy, look, hive && total ? settled / total : 0, [
        this.icon(cap.agent, 36),
        div().h(3),
        div().text_size(14.5).font_semibold().text_color(t.foreground).child("PM"),
        ...(cap.model ? [div().text_size(11.5).text_color(t.muted).child(cap.model)] : []),
        div().text_size(12).text_color(closed ? GREEN : t.muted).when(closed, (el) => el.font_semibold())
          .child(closed ? `收工 · ${settled}/${total}` : total ? `${settled}/${total} 完成` : "開工中"),
      ]));
    }
    for (const n of names) {
      if (!pos[n]) continue;
      const st = stateOf(n), pg = prog[n];
      const complete = pg.given > 0 && pg.open === 0 && st !== "working";
      const look = !hive ? plain : this.look(st, complete, lit.has(n));
      hexes.push(this.hexagon(g, `hx-${n}`, pos[n][0], pos[n][1], look, hive && pg.given ? pg.settled / pg.given : 0,
        this.memberBody(t, members, n, pg, st)));
    }
    const ghost = { fill: "#FAFAFA", border: GREY, width: 1.5, dash: [4, 4] };
    const seat = (key, x, y, text) => this.hexagon(g, key, x, y, ghost, 0, [div().text_size(12).text_color(t.dim).child(text)]);
    if (!cap) hexes.push(seat("hx-wait-lead", g.cx, g.cy, "等 PM 開工"));
    for (let i = names.length; i < names.length + ghosts && i < g.slots.length; i++) {
      hexes.push(seat(`hx-seat-${i}`, g.cx + g.slots[i][0], g.cy + g.slots[i][1], "等成員加入"));
    }
    const canvas = div().relative().w(g.w).h(g.h).flex_none().children(hexes).children(edges);

    const swatch = (color, dash) => div().relative().w(20).h(4)
      .child(paint((dash ? PathBuilder.stroke(2.5).dash_array(dash) : PathBuilder.stroke(2.5)).move_to(0, 2).line_to(20, 2).build(), color));
    const legend = h_flex().gap(16).items_center().px(18).pt(10).pb(16)
      .child(h_flex().gap(6).items_center().child(swatch(GREEN)).child(div().text_size(12).text_color(t.muted).child("任務進度")))
      .child(h_flex().gap(6).items_center().child(swatch(BLUE)).child(div().text_size(12).text_color(t.muted).child("剛送出的訊息")))
      .child(h_flex().gap(6).items_center().child(swatch(AMBER, [5, 4])).child(div().text_size(12).text_color(t.muted).child("等你處理")));

    return v_flex().id("graph").flex_1().min_h(0).overflow_y_scrollbar()
      .child(this.replayBar(t, b, members))
      .child(h_flex().justify_center().pt(10).pb(2).child(canvas))
      .child(this.feed(t, members, posts, this.banner ? 2 : 3))
      .when(hive, (el) => el.child(legend));
  }

  // The last few posts, newest first, with a bar in the sender's colour.
  feed(t, members, posts, rows = 3) {
    const recent = posts.slice(-rows).reverse();
    if (!recent.length) return div().px(18).pt(10).text_size(12.5).text_color(t.dim).child("PM 開工後，對話會出現在這裡。");
    return v_flex().px(16).pt(8).gap(6)
      .child(div().px(2).text_size(12).text_color(t.muted).child("最新對話"))
      .children(recent.map((p, i) => {
        const color = VENDOR[members[p.from]?.agent] ?? GREY;
        const to = (p.to ?? []).map((n) => roleOf(members, n)).join("、") || "大家";
        return h_flex().id(`feed-${p.seq}`).gap(10).items_center().px(10).py(8).rounded(9).bg(t.background)
          .border_1().border_color(p.done ? GREEN : t.border).opacity(i === 0 ? 1 : 0.7)
          .child(div().w(3).h(32).rounded(2).bg(color).flex_none())
          .child(v_flex().flex_1().min_w(0).gap(2)
            .child(h_flex().gap(6).items_center()
              .child(this.icon(members[p.from]?.agent, 14))
              .child(div().text_size(12.5).font_semibold().text_color(t.foreground).child(roleOf(members, p.from)))
              .child(div().text_size(12).text_color(t.dim).child("→"))
              .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(to))
              .when(!!p.done, (el) => el.child(div().px(6).rounded(5).bg(GREEN_FILL).text_color(GREEN).text_size(11).font_semibold().child("完成")))
              .child(div().text_size(11.5).text_color(t.dim).child(clock(p.at))))
            .child(div().truncate().text_size(12.5).text_color(t.foreground).child(strip(p.text))));
      }));
  }

  replayBar(t, b, members) {
    const all = b?.posts ?? [];
    const n = all.length;
    const at = this.cursor ?? n;
    const first = all[0], upto = all[Math.max(0, at - 1)];
    const end = this.cursor == null && !closedRun(all) ? Date.now() : ms(upto?.at);
    const btn = (id, glyph, onClick, on) => div().id(id).w(30).h(30).rounded(8).flex().items_center().justify_center()
      .cursor_pointer().bg(on ? t.hover : t.surface ?? t.background).hover((s) => s.bg(t.hover))
      .text_size(12.5).text_color(t.foreground).on_click(onClick).child(glyph);
    const s = this.slider;
    const slider = s ? Slider.new(s).w_full().child(
      SliderTrack.new(s).flex().items_center().h(20).w_full().child(
        SliderIndicator.new(s).relative().w_full().h(3).rounded(2).bg(t.border)
          .range_style((fill) => fill.rounded(2).bg(t.foreground))
          .child(SliderThumb.new(s).size(13).rounded(7).bg(t.foreground).ml(-6)))) : div().h(20);
    // The whole run as one strip: a tick per post in the sender's colour (taller for the
    // PM, green and tallest for [done]); click one to jump there.
    const ticks = n ? h_flex().h(18).w_full().items_end().gap(n > 120 ? 0 : 1).children(all.map((p, i) => {
      const color = p.done ? GREEN : VENDOR[members[p.from]?.agent] ?? GREY;
      // each post owns an equal slot (so ticks line up with the slider); the bar in it stays narrow
      return div().id(`tick-${i}`).flex_1().min_w(1).h_full().flex().items_end().justify_center()
        .cursor_pointer().on_click((_, cx) => this.seek(i + 1, cx, true))
        .child(div().w_full().max_w(12).h(p.done ? 18 : p.from === LEAD ? 12 : 8).rounded(1).bg(color).opacity(i < at ? 1 : 0.25));
    })) : div().h(18);
    const chip = (id, label, on, onClick) => div().id(id).px(9).h(26).rounded(7).flex().items_center().cursor_pointer()
      .bg(on ? t.background : t.hover).when(on, (el) => el.border_1().border_color(t.border))
      .text_size(12.5).text_color(on ? t.foreground : t.muted).on_click(onClick).child(label);
    return v_flex().px(18).pt(12).gap(6)
      .child(h_flex().gap(3).items_center()
        .child(btn("first", "⏮", (_, cx) => this.seek(0, cx)))
        .child(btn("prev", "◀", (_, cx) => this.seek(at - 1, cx)))
        .child(btn("play", this.playing ? "⏸" : "▶", (_, cx) => {
          if (this.playing) this.playing = false;
          else { if (this.cursor == null) this.cursor = 0; this.playing = true; }
          this.slider?.set_value(this.cursor ?? n);
          cx.notify();
        }, true))
        .child(btn("next", "▶", (_, cx) => this.seek(at + 1, cx, true)))
        .child(div().w(8))
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child(this.cursor == null ? `${n} 則貼文` : `第 ${at} / ${n} 則`))
        .child(div().flex_1())
        .child(div().text_size(12.5).text_color(t.muted).child(first ? `歷時 ${span(ms(first.at), end)}` : "")))
      .child(ticks)
      .child(slider)
      .child(h_flex().gap(6).items_center()
        .child(h_flex().p(3).gap(2).rounded(9).bg(t.hover)
          .child(chip("m-hive", "蜂巢", this.mode === "hive", (_, cx) => { this.mode = "hive"; cx.notify(); }))
          .child(chip("m-mentions", "點名", this.mode === "mentions", (_, cx) => { this.mode = "mentions"; cx.notify(); })))
        .child(div().flex_1())
        .child(chip("pacing", this.pacing === "even" ? "平均間隔" : "照實際時間", false, (_, cx) => { this.pacing = this.pacing === "even" ? "real" : "even"; cx.notify(); }))
        .child(chip("speed", `${this.speed}×`, false, (_, cx) => { this.speed = this.speed >= 4 ? 1 : this.speed * 2; cx.notify(); })));
  }

  // ---- other tabs ----

  postCard(t, p, members) {
    const from = members[p.from];
    const to = (p.to ?? []).map((n) => roleOf(members, n)).join("、") || "大家";
    const text = strip(p.text);
    return v_flex().id(`p-${p.seq}`).w_full().p(12).gap(6).rounded(10).bg(t.background)
      .border_1().border_color(p.done ? GREEN : t.border)
      .child(h_flex().gap(8).items_center()
        .child(this.icon(from?.agent, 16))
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child(roleOf(members, p.from)))
        .child(div().text_size(12).text_color(t.dim).child("→"))
        .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(t.muted).child(to))
        .when(!!p.done, (el) => el.child(div().px(7).py(1).rounded(5).bg(GREEN_FILL).text_color(GREEN).text_size(11.5).font_semibold().child("完成")))
        .child(div().text_size(12).text_color(t.dim).child(`#${p.seq} ${clock(p.at)}`)))
      .child(div().text_size(13).line_height("20px").text_color(t.foreground).child(text.slice(0, 420) + (text.length > 420 ? "…" : "")));
  }

  boardTab(t, b, posts) {
    const members = b?.members ?? {};
    if (!posts.length) return div().p(20).text_size(13).text_color(t.dim).child("PM 開工後，貼文會出現在這裡。");
    return v_flex().id("posts").flex_1().min_h(0).p(16).gap(10).overflow_y_scrollbar()
      .children([...posts].reverse().map((p) => this.postCard(t, p, members)));
  }

  membersTab(t, b, posts, live) {
    const members = b?.members ?? {};
    const prog = progress(members, posts);
    const card = (n) => {
      const m = members[n];
      const st = this.liveState(m, live);
      const pg = prog[n];
      const pct = pg?.given ? pg.settled / pg.given : 0;
      return v_flex().id(`mem-${n}`).p(14).gap(8).rounded(10).bg(t.background).border_1().border_color(st === "blocked" ? AMBER : t.border)
        .when(!!m.terminal, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)))
        .on_click(() => this.goTo(m.terminal))
        .child(h_flex().gap(10).items_center()
          .child(this.icon(m.agent, 24))
          .child(v_flex().flex_1().min_w(0)
            .child(div().text_size(14).font_semibold().text_color(t.foreground).child(`${roleOf(members, n)}　${n}`))
            .child(div().text_size(12).text_color(t.muted).child([VENDOR_NAME[m.agent] ?? m.agent, m.model, m.terminal].filter(Boolean).join(" · "))))
          .child(div().px(8).py(2).rounded(6).text_size(12)
            .bg(st === "blocked" ? AMBER_FILL : st === "working" ? "#EFF4FC" : "#F2F3F5")
            .text_color(st === "blocked" ? AMBER : st === "working" ? BLUE : t.muted)
            .child(STATE[st] ?? st)))
        .when(n !== LEAD, (el) => el
          .child(h_flex().w_full().h(4).rounded(2).bg(t.border)
            .child(div().h_full().rounded(2).bg(GREEN).flex_grow(pct)).child(div().h_full().flex_grow(1 - pct)))
          .child(div().text_size(12).text_color(t.dim).child(`任務 ${pg?.settled ?? 0}/${pg?.given ?? 0} 完成 · 貼文 ${pg?.posts ?? 0} 則`)));
    };
    const order = [...(members[LEAD] ? [LEAD] : []), ...ordered(members)];
    return v_flex().id("members").flex_1().min_h(0).p(16).gap(10).overflow_y_scrollbar().children(order.map(card));
  }

  overviewTab(t, b, posts) {
    const members = b?.members ?? {};
    const prog = progress(members, posts);
    const names = ordered(members);
    const total = names.reduce((s, n) => s + prog[n].given, 0);
    const settled = names.reduce((s, n) => s + prog[n].settled, 0);
    const first = posts[0], last = posts[posts.length - 1];
    const stat = (label, value) => v_flex().flex_1().p(12).gap(4).rounded(10).bg(t.background).border_1().border_color(t.border)
      .child(div().text_size(12).text_color(t.muted).child(label))
      .child(div().text_size(18).font_semibold().text_color(t.foreground).child(value));
    return v_flex().id("overview").flex_1().min_h(0).p(16).gap(12).overflow_y_scrollbar()
      .child(h_flex().gap(8)
        .child(stat("貼文", String(posts.length)))
        .child(stat("任務", `${settled}/${total}`))
        .child(stat("歷時", first ? span(ms(first.at), this.cursor == null && !closedRun(posts) ? Date.now() : ms(last.at)) : "—")))
      .child(v_flex().p(14).gap(10).rounded(10).bg(t.background).border_1().border_color(t.border).children(names.map((n) => {
        const pg = prog[n], pct = pg.given ? pg.settled / pg.given : 0;
        return h_flex().gap(10).items_center()
          .child(this.icon(members[n].agent, 18))
          .child(div().w(40).text_size(13).font_semibold().text_color(t.foreground).child(roleOf(members, n)))
          .child(h_flex().flex_1().h(5).rounded(3).bg(t.border)
            .child(div().h_full().rounded(3).bg(GREEN).flex_grow(pct)).child(div().h_full().flex_grow(1 - pct)))
          .child(div().w(36).text_size(12.5).text_color(t.muted).child(`${pg.settled}/${pg.given}`));
      })))
      .when(!!last, (el) => el.child(div().text_size(12.5).text_color(t.muted).child("最新")).child(this.postCard(t, last, members)));
  }

  render() {
    const t = theme();
    const b = this.board;
    const members = b?.members ?? {};
    const live = new Map(terminals().map((x) => [x.address, x]));
    for (const m of Object.values(members)) this.liveState(m, live);
    const all = b?.posts ?? [];
    const posts = this.cursor == null ? all : all.slice(0, this.cursor);
    const banner = this.waiting(t, members, live);
    this.banner = !!banner;
    let body;
    if (this.error) body = div().p(20).text_size(13).text_color(AMBER).child(`讀不到看板：${this.error}`);
    else if (this.tab === "board") body = this.boardTab(t, b, posts);
    else if (this.tab === "members") body = this.membersTab(t, b, posts, live);
    else if (this.tab === "overview") body = this.overviewTab(t, b, posts);
    else body = this.graph(t, b, posts, live);
    return v_flex().id("swarm-root").size_full().bg(t.surface ?? t.background)
      .on_size_change((size, cx) => { if (Math.abs(size.width - this.width) > 1) { this.width = size.width; cx.notify(); } })
      .child(this.header(t, b))
      .child(this.tabs(t, all.length, Object.keys(members).length))
      .when(!!banner, (el) => el.child(banner))
      .child(body);
  }
}
