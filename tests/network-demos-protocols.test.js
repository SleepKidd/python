import { test } from "node:test";
import assert from "node:assert/strict";
import { protocols } from "../src/networkDemosProtocols.js";

const run = (id, values = {}) => protocols[id].build(values);
const field = (step, key) => step.details?.find(([k]) => k === key)?.[1];
const packets = (result) => result.steps.map((s) => s.packet).filter(Boolean);
const last = (result) => result.steps.at(-1);
const combinations = (params) =>
  params.reduce(
    (all, param) =>
      all.flatMap((row) =>
        param.options.map((option) => ({ ...row, [param.id]: option.value })),
      ),
    [{}],
  );

test("all 15 transport/application/security models render every parameter combination", () => {
  assert.deepEqual(Object.keys(protocols), [
    ...Array.from({ length: 6 }, (_, j) => `n6-${j}`),
    ...Array.from({ length: 6 }, (_, j) => `n7-${j}`),
    "n8-0",
    "n8-1",
    "n8-2",
  ]);
  let variants = 0;
  for (const [id, model] of Object.entries(protocols)) {
    assert(model.title && model.why && model.analogy, id);
    assert(model.nodes.length >= 2 && model.nodes.length <= 5, id);
    const nodes = new Set(model.nodes.map((node) => node.id));
    assert.equal(nodes.size, model.nodes.length, id);
    assert(
      model.params.every((param) =>
        param.options.some((o) => o.value === param.default),
      ),
      id,
    );
    assert(
      model.challenge.prompt &&
        model.challenge.explanation &&
        model.challenge.hints.length >= 3,
      id,
    );
    assert(model.challenge.options[model.challenge.correct], id);
    for (const config of combinations(model.params)) {
      variants++;
      const modelResult = model.build(config);
      assert(modelResult.summary, id);
      assert(
        modelResult.steps.length >= 3 && modelResult.steps.length <= 20,
        id,
      );
      assert.deepEqual(
        modelResult,
        model.build(config),
        `${id} must be deterministic and independent of previous run`,
      );
      for (const s of modelResult.steps) {
        assert(s.title && s.explain, id);
        assert(
          (s.active || []).every((x) => nodes.has(x)),
          `${id}: ${s.title} has unknown active node`,
        );
        if (s.from || s.to || s.packet) {
          assert(
            nodes.has(s.from) && nodes.has(s.to) && s.from !== s.to && s.packet,
            `${id}: ${s.title} has invalid packet direction`,
          );
        }
        for (const [key, val] of [...(s.details || []), ...(s.state || [])]) {
          assert(
            typeof key === "string" &&
              key.length &&
              typeof val === "string" &&
              val.length,
            `${id} has a missing detail value`,
          );
        }
      }
    }
  }
  assert(variants >= 55);
});

test("port dispatch distinguishes TCP and UDP and reverses src/dst on response", () => {
  for (const [service, proto, port] of [
    ["web", "TCP", 443],
    ["dns", "UDP", 53],
    ["dns-tcp", "TCP", 53],
  ]) {
    const result = run("n6-0", { service });
    const reply = last(result);
    assert.equal(field(reply, "Протокол"), proto);
    assert.equal(field(reply, "Откуда"), `192.0.2.9:${port}`);
    assert.equal(field(reply, "Куда"), "192.0.2.5:51000");
  }
  assert(packets(run("n6-0", { service: "closed" })).includes("RST+ACK"));
});

test("TCP handshake consumes each SYN and repeats same sequence number on lost SYN", () => {
  const normal = run("n6-1", { seq: "large", outcome: "normal" });
  assert.equal(
    field(
      normal.steps.find((s) => s.packet === "SYN+ACK"),
      "ACK",
    ),
    "251",
  );
  assert.equal(
    field(
      normal.steps.find((s) => s.packet === "ACK"),
      "ACK",
    ),
    "921",
  );
  const retry = run("n6-1", { seq: "large", outcome: "loss" });
  assert.equal(
    field(
      retry.steps.find((s) => s.packet === "SYN (повтор)"),
      "SEQ",
    ),
    "250",
  );
  assert.equal(
    field(
      retry.steps.find((s) => s.packet === "ACK"),
      "SEQ",
    ),
    "251",
  );
  const closed = run("n6-1", { outcome: "closed" });
  assert(packets(closed).includes("RST+ACK"));
  assert(!packets(closed).includes("ACK"));
  assert.match(closed.summary, /не установлено/);
});

test("TCP cumulative ACK does not jump across a missing segment", () => {
  for (const event of ["loss", "reorder"]) {
    const result = run("n6-2", { event });
    assert.deepEqual(
      result.steps
        .filter((s) => s.from === "server")
        .map((s) => field(s, "ACK")),
      ["101", "101", "301"],
    );
  }
  assert.deepEqual(
    run("n6-2", { event: "duplicate" })
      .steps.filter((s) => s.from === "server")
      .map((s) => field(s, "ACK")),
    ["101", "201", "201", "301"],
  );
});

test("UDP exposes datagram loss, duplicate and reordered messages without ACK", () => {
  const result = run("n6-3", { delivery: "mixed" });
  assert.deepEqual(packets(result), ["UDP · №1", "UDP · №3", "UDP · №2"]);
  assert.match(run("n6-3", { delivery: "duplicate" }).summary, /1, 2, 2, 3, 4/);
  assert.equal(
    field(
      result.steps.find((s) => s.packet),
      "Длина UDP",
    ),
    "12 байт",
  );
});

test("ICMP TTL expires on the proper hop; blocked reply differs from expiration", () => {
  assert.equal(
    run("n6-4", { ttl: "1" }).steps.find(
      (s) => s.packet === "ICMP Time Exceeded",
    ).from,
    "r1",
  );
  assert.equal(
    run("n6-4", { ttl: "2" }).steps.find(
      (s) => s.packet === "ICMP Time Exceeded",
    ).from,
    "r2",
  );
  const pass = run("n6-4", { ttl: "4" });
  assert.equal(
    field(
      pass.steps.find((s) => s.to === "server" && s.packet),
      "TTL",
    ),
    "2",
  );
  assert.equal(field(last(pass), "TTL"), "62");
  const block = run("n6-4", { ttl: "4", reply: "block" });
  assert(
    !packets(block).some((s) => s.includes("Reply") || s.includes("Exceeded")),
  );
  assert.match(block.summary, /тайм-аут/);
});

test("MTU calculation includes headers and delivers exactly 3000 TCP payload bytes", () => {
  for (const [ip, path, max] of [
    ["v4", "1500", 1460],
    ["v4", "1280", 1240],
    ["v6", "1500", 1440],
    ["v6", "1280", 1220],
  ]) {
    const result = run("n6-5", { ip, path });
    const segments = result.steps.filter((s) => s.from === "router");
    assert.equal(parseInt(field(segments[0], "Данные")), max);
    assert.equal(
      segments.reduce((n, s) => n + parseInt(field(s, "Данные")), 0),
      3000,
    );
    assert(
      segments.every((s) => parseInt(field(s, "IP-пакет")) <= Number(path)),
    );
  }
});

test("DHCP lease applied only after ACK; exhaustion, renewal and expiry are separate outcomes", () => {
  const result = run("n7-0", { pool: "free" });
  for (const s of result.steps.slice(
    0,
    result.steps.findIndex((s) => s.packet === "DHCP ACK"),
  )) {
    assert(
      !s.state?.some(([k, v]) => k === "IPv4 клиента" && v === "192.0.2.7"),
    );
  }
  assert.match(result.summary, /21:00/);
  assert(
    !packets(run("n7-0", { pool: "full" })).some(
      (p) => p.includes("Offer") || p.includes("ACK"),
    ),
  );
  assert.match(run("n7-0", { pool: "free", renew: "no" }).summary, /17:00/);
});

test("DNS alias lookup, IPv6 record and nonexistent names", () => {
  assert(packets(run("n7-1", { type: "A", name: "alias" })).includes("CNAME"));
  assert.match(
    run("n7-1", { type: "AAAA", name: "direct" }).summary,
    /2001:db8::6/,
  );
  assert.match(run("n7-1", { name: "missing" }).summary, /NXDOMAIN/);
});

test("DNS cached records expire exactly at the TTL boundary", () => {
  for (const [time, ip, ttl] of [
    ["30", "192.0.2.4", "90 с"],
    ["90", "192.0.2.4", "30 с"],
    ["120", "192.0.2.9", "120 с"],
    ["180", "192.0.2.9", "120 с"],
  ]) {
    const result = run("n7-2", { at: time });
    assert.equal(field(last(result), "A"), ip);
    assert.equal(field(last(result), "TTL"), ttl);
  }
});

test("HTTP reports correct status, and POST length matches actual body bytes", () => {
  for (const [kind, status] of [
    ["get", "200 OK"],
    ["missing", "404 Not Found"],
    ["post", "201 Created"],
    ["error", "500 Internal Server Error"],
  ]) {
    assert(packets(run("n7-3", { case: kind })).includes(status));
  }
  const post = run("n7-3", { case: "post" }).steps.find(
    (s) => s.packet === "POST /notes",
  );
  assert.equal(
    Number(field(post, "Content-Length")),
    Buffer.byteLength(field(post, "Тело"), "utf8"),
  );
});

test("HTTPS stops before HTTP when DNS fails or certificate is invalid", () => {
  assert(!packets(run("n7-4", { case: "offline" })).includes("SYN"));
  assert(
    !packets(run("n7-4", { case: "badcert" })).some((s) =>
      s.includes("защищённые данные"),
    ),
  );
  assert(packets(run("n7-4", { case: "fresh" })).includes("DNS A lab.test"));
  assert(!packets(run("n7-4", { case: "cached" })).includes("DNS A lab.test"));
});

test("recursive DNS separates delegation, missing name and missing record type", () => {
  assert(packets(run("n7-5", { name: "A" })).includes("Referral · NS test."));
  assert.match(run("n7-5", { name: "AAAA" }).summary, /NOERROR/);
  assert.match(run("n7-5", { name: "missing" }).summary, /NXDOMAIN/);
  assert(
    !run("n7-5", { name: "A", cache: "zone" }).steps.some(
      (s) => s.to === "root" || s.to === "parent",
    ),
  );
});

test("TLS never advances to application data for a rejected certificate", () => {
  for (const cert of ["name", "expired", "untrusted"])
    assert(!packets(run("n8-0", { cert })).includes("TLS Application Data"));
  assert(
    packets(run("n8-0", { cert: "valid" })).includes("TLS Application Data"),
  );
});

test("VPN forwards only successfully verified inner packets", () => {
  assert.equal(last(run("n8-1", { tunnel: "ok" })).to, "b");
  assert(!run("n8-1", { tunnel: "tamper" }).steps.some((s) => s.to === "b"));
});

test("stateful firewall permits an established reply but denies new reverse connection", () => {
  for (const mode of ["web", "reply"])
    assert.match(run("n8-2", { packet: mode }).summary, /пропущен/);
  for (const mode of ["other", "new"])
    assert.match(run("n8-2", { packet: mode }).summary, /отброшен/);
});
