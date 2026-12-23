import { test } from "node:test";
import assert from "node:assert/strict";
import { extras } from "../src/networkDemosExtras.js";

const combo = (params) =>
  params.reduce(
    (items, p) =>
      items.flatMap((item) =>
        p.options.map((o) => ({ ...item, [p.id]: o.value })),
      ),
    [{}],
  );
const rows = (steps) => steps.flatMap((s) => s.state ?? []);
function build(id, params) {
  return extras[id].build(params);
}

test("all extra lessons have usable models for every parameter combination", () => {
  assert.equal(Object.keys(extras).length, 11);
  let branches = 0;
  for (const [id, m] of Object.entries(extras)) {
    assert.ok(m.title && m.why && m.analogy, id);
    assert.ok(m.nodes.length > 0 && m.nodes.length <= 5, id);
    const ids = new Set(m.nodes.map((n) => n.id));
    assert.equal(ids.size, m.nodes.length, id);
    assert.ok(m.params.length, id);
    for (const p of m.params)
      assert.ok(
        p.options.some((o) => o.value === p.default),
        id,
      );
    assert.ok(
      m.challenge.correct >= 0 &&
        m.challenge.correct < m.challenge.options.length,
      id,
    );
    assert.ok(m.challenge.hints.length >= 3, id);
    for (const params of combo(m.params)) {
      const a = m.build(params),
        b = m.build(params);
      assert.deepEqual(a, b, id);
      assert.ok(a.steps.length >= 2 && a.summary, id);
      for (const s of a.steps) {
        assert.ok(s.title && s.explain, id);
        assert.ok(
          s.active.every((v) => ids.has(v)),
          id,
        );
        if (s.from || s.to) {
          assert.ok(ids.has(s.from) && ids.has(s.to) && s.packet, id);
        }
        for (const row of [...(s.details ?? []), ...(s.state ?? [])]) {
          assert.ok(
            Array.isArray(row) &&
              row.length === 2 &&
              row.every((v) => typeof v === "string"),
            id,
          );
        }
      }
      branches++;
    }
  }
  assert.equal(branches, 57);
});

test("intranet reaches local switch without WAN; failed external link stops before service", () => {
  const local = build("n0-3", { medium: "wifi", target: "local" });
  const remote = build("n0-3", { medium: "cable", target: "remote" });
  assert.ok(!local.steps.some((s) => s.to === "branch"));
  assert.ok(remote.steps.some((s) => s.to === "branch"));
  assert.ok(
    !build("n0-2", { service: "mail", link: "fail" }).steps.some(
      (s) => s.to === "mail",
    ),
  );
  assert.ok(
    build("n0-2", { service: "mail", link: "ok" }).steps.some(
      (s) => s.to === "mail",
    ),
  );
});

test("topology reserve is conditional and guest segmentation is enforced", () => {
  const dead = build("n0-4", { shape: "star", failure: "center" });
  assert.ok(!dead.steps.some((s) => s.to === "b"));
  const backup = build("n0-4", { shape: "backup", failure: "center" });
  assert.ok(backup.steps.some((s) => s.from === "s2" && s.to === "b"));
  assert.ok(
    !build("n5-4", { who: "guest", target: "docs" }).steps.some(
      (s) => s.to === "docs",
    ),
  );
  assert.ok(
    build("n5-4", { who: "staff", target: "docs" }).steps.some(
      (s) => s.to === "docs",
    ),
  );
});

test("Wi-Fi fails on wrong password; DHCP plan shows collisions conditionally", () => {
  for (const mode of ["wpa2", "wpa3"]) {
    assert.ok(
      !build("n8-3", { mode, password: "wrong" }).steps.some(
        (s) => s.to === "lan",
      ),
    );
    assert.ok(
      build("n8-3", { mode, password: "right" }).steps.some(
        (s) => s.to === "lan",
      ),
    );
  }
  assert.ok(
    rows(build("n8-4", { setup: "conflict" }).steps).some(
      ([k, v]) => k === "Конфликт" && v === "Да",
    ),
  );
  for (const setup of ["safe", "reserved"])
    assert.ok(
      rows(build("n8-4", { setup }).steps).some(
        ([k, v]) => k === "Конфликт" && v === "Нет",
      ),
    );
});

test("diagnostics stop at failed layer; packet trace differentiates timeout from refusal", () => {
  assert.ok(
    !build("n9-0", { problem: "cable" }).steps.some((s) => s.to === "dns"),
  );
  assert.ok(
    !build("n9-0", { problem: "dns" }).steps.some((s) => s.to === "web"),
  );
  assert.ok(
    build("n9-0", { problem: "http" }).steps.some(
      (s) => s.packet === "503 Service Unavailable",
    ),
  );
  assert.ok(
    build("n9-1", { event: "closed" }).steps.some(
      (s) => s.packet === "TCP RST+ACK",
    ),
  );
  assert.ok(
    !build("n9-1", { event: "timeout" }).steps.some((s) =>
      s.packet?.includes("RST"),
    ),
  );
});

test("delay uses bits not bytes; three consecutive monitoring samples required", () => {
  assert.match(
    build("n9-2", { speed: "100", rtt: "20", size: "1" }).summary,
    /20 \+ 80 = 100 мс/,
  );
  assert.match(
    build("n9-2", { speed: "10", rtt: "200", size: "0.1" }).summary,
    /200 \+ 80 = 280 мс/,
  );
  const state = (condition, policy) =>
    rows(build("n9-3", { threshold: "100", condition, policy }).steps)
      .filter(([k]) => k === "Тревога сейчас")
      .map(([, v]) => v);
  assert.ok(!state("spike", "triple").includes("Да"));
  assert.deepEqual(state("slow", "triple"), ["Нет", "Нет", "Нет", "Да", "Нет"]);
  assert.ok(state("spike", "single").includes("Да"));
});
test("timestamp reconciliation with either sign produces same event timeline", () => {
  const normalized = (offset) =>
    build("n9-4", { offset, result: "503" }).steps.at(-1).state;
  assert.deepEqual(normalized("0"), normalized("2"));
  assert.deepEqual(normalized("0"), normalized("-2"));
  assert.deepEqual(
    normalized("0").find(([k]) => k === "Обработка"),
    ["Обработка", "280 мс"],
  );
});
