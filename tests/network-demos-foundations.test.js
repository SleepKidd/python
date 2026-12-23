import { test } from "node:test";
import assert from "node:assert/strict";
import {
  foundations,
  ipv4Block,
  chooseRoute,
} from "../src/networkDemosFoundations.js";

// A generator must be deterministic and valid at every combination of controls,
// including non-default branches. The browser only consumes this model contract.
function* combinations(params, i = 0, values = {}) {
  if (i === params.length) {
    yield values;
    return;
  }
  for (const option of params[i].options)
    yield* combinations(params, i + 1, {
      ...values,
      [params[i].id]: option.value,
    });
}
const rows = (state) => Object.fromEntries(state ?? []);
const required = [
  "n0-0",
  "n0-1",
  "n1-0",
  "n1-1",
  "n1-2",
  "n1-3",
  "n1-4",
  "n2-0",
  "n2-1",
  "n2-2",
  "n2-3",
  "n2-4",
  "n3-0",
  "n3-1",
  "n3-2",
  "n3-3",
  "n3-4",
  "n3-5",
  "n4-0",
  "n4-1",
  "n4-2",
  "n4-3",
  "n4-4",
  "n5-0",
  "n5-1",
  "n5-2",
  "n5-3",
];
test("all foundation lesson models validate and distinguish parameter choices", () => {
  assert.deepEqual(Object.keys(foundations).sort(), required.sort());
  for (const [id, demo] of Object.entries(foundations)) {
    assert.ok(demo.title && demo.why && demo.analogy, id);
    assert.ok(demo.nodes.length >= 2 && demo.nodes.length <= 5, id);
    const nodes = new Set(demo.nodes.map((n) => n.id));
    assert.equal(nodes.size, demo.nodes.length, id);
    assert.ok(demo.params.length > 0, id);
    for (const p of demo.params) {
      assert.ok(p.options.length >= 2, id);
      assert.ok(
        p.options.some((o) => o.value === p.default),
        id,
      );
      assert.equal(
        new Set(p.options.map((o) => o.value)).size,
        p.options.length,
        id,
      );
    }
    assert.ok(demo.challenge.hints.length >= 3, id);
    assert.ok(demo.challenge.options[demo.challenge.correct], id);
    const results = [];
    for (const input of combinations(demo.params)) {
      const a = demo.build(input),
        b = demo.build(input);
      assert.deepEqual(a, b, id);
      assert.ok(a.steps.length >= 2 && a.summary, id);
      for (const s of a.steps) {
        assert.ok(
          typeof s.title === "string" &&
            s.title &&
            typeof s.explain === "string" &&
            s.explain,
          id,
        );
        assert.ok(!s.from || nodes.has(s.from), id + ": from " + s.from);
        assert.ok(!s.to || nodes.has(s.to), id + ": to " + s.to);
        assert.ok(!s.packet || (s.from && s.to), id);
        assert.ok(
          (s.active ?? []).every((k) => nodes.has(k)),
          id,
        );
        for (const row of [...(s.details ?? []), ...(s.state ?? [])])
          assert.ok(
            row.length === 2 && row.every((v) => typeof v === "string"),
            id + ": " + JSON.stringify(row),
          );
      }
      results.push(JSON.stringify(a));
    }
    assert.ok(new Set(results).size > 1, id + ": no changes between options");
  }
});
test("IPv4 boundaries and mask sizes", () => {
  assert.deepEqual(ipv4Block("192.0.2.141", 26), {
    network: "192.0.2.128",
    broadcast: "192.0.2.191",
    mask: "255.255.255.192",
    size: 64,
    hosts: 62,
    firstHost: "192.0.2.129",
    lastHost: "192.0.2.190",
  });
  assert.equal(ipv4Block("192.0.2.64", 26).network, "192.0.2.64");
  assert.equal(ipv4Block("192.0.2.63", 26).broadcast, "192.0.2.63");
  assert.equal(ipv4Block("192.0.2.16", 28).hosts, 14);
  assert.equal(ipv4Block("192.0.2.1", 24).hosts, 254);
  assert.equal(ipv4Block("192.0.2.1", 0).network, "0.0.0.0");
  assert.equal(
    rows(foundations["n4-4"].build({ devices: "25" }).steps[2].state)["Блок"],
    "/27",
  );
});
test("longest prefix match and no route", () => {
  const entries = [
    { net: "0.0.0.0", p: 0 },
    { net: "198.51.100.0", p: 24 },
    { net: "198.51.100.128", p: 25 },
  ];
  assert.equal(chooseRoute("198.51.100.160", entries).p, 25);
  assert.equal(chooseRoute("198.51.100.12", entries).p, 24);
  assert.equal(chooseRoute("203.0.113.1", entries).p, 0);
  assert.equal(chooseRoute("203.0.113.1", entries.slice(1)), undefined);
  assert.match(
    foundations["n5-0"].build({ address: "203.0.113.8", policy: "missing" })
      .summary,
    /не пересылается/,
  );
});
test("Ethernet CRC detects one changed bit", () => {
  const normal = rows(
    foundations["n2-2"].build({ error: "none" }).steps.at(-1).state,
  );
  const damaged = rows(
    foundations["n2-2"].build({ error: "bit" }).steps.at(-1).state,
  );
  assert.equal(normal["Переданный FCS"], normal["Вычисленный FCS"]);
  assert.notEqual(damaged["Переданный FCS"], damaged["Вычисленный FCS"]);
  assert.equal(damaged["Итог"], "Кадр отброшен");
});
test("NAT and VLAN route to the correct internal devices", () => {
  const a = foundations["n5-2"]
    .build({ connections: "one", reply: "known" })
    .steps.at(-1);
  const b = foundations["n5-2"]
    .build({ connections: "two", reply: "known" })
    .steps.at(-1);
  assert.equal(a.to, "a");
  assert.equal(b.to, "b");
  assert.equal(rows(b.state)["Назначение"], "10.0.0.3:5000");
  assert.equal(
    foundations["n5-2"]
      .build({ connections: "two", reply: "unknown" })
      .steps.at(-1).to,
    undefined,
  );
  assert.ok(
    !foundations["n5-3"]
      .build({ group: "20", frame: "broadcast" })
      .steps.some((s) => s.to === "c"),
  );
  assert.ok(
    foundations["n5-3"]
      .build({ group: "10", frame: "broadcast" })
      .steps.some((s) => s.to === "c"),
  );
});
test("ARP and NDP use correct target and cache behaviour", () => {
  const remote = foundations["n2-4"].build({
    target: "remote",
    cache: "empty",
  }).steps;
  assert.equal(rows(remote[0].state)["Следующий IP"], "192.0.2.1");
  assert.equal(remote.at(-1).to, "r");
  assert.ok(
    !foundations["n2-4"]
      .build({ target: "local", cache: "known" })
      .steps.some((s) => s.packet?.includes("ARP Request")),
  );
  const ndp = foundations["n3-5"].build({
    cache: "empty",
    interface: "local",
  }).steps;
  assert.ok(ndp.some((s) => s.packet?.includes("Neighbor Solicitation")));
  assert.ok(
    !foundations["n3-5"]
      .build({ cache: "known", interface: "local" })
      .steps.some((s) => s.packet?.includes("Neighbor Solicitation")),
  );
  assert.ok(
    !foundations["n3-5"]
      .build({ cache: "empty", interface: "other" })
      .steps.some((s) => s.to === "b"),
  );
});
test("IPv6 compression preserves full address and chooses first tied run", () => {
  const result = foundations["n3-3"].build({ address: "two" }).steps.at(-1);
  assert.equal(rows(result.state)["Результат"], "2001:db8::1234:0:0:1");
  assert.equal(
    rows(result.state)["Восстановлено"],
    "2001:0db8:0000:0000:1234:0000:0000:0001",
  );
});
