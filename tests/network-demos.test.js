import test from "node:test";
import assert from "node:assert/strict";
import {
  networkDemos,
  defaultParameters,
  diagramPositions,
  messageEdges,
  packetPosition,
} from "../src/networkDemos.js";
import { ipv4Block, chooseRoute } from "../src/networkDemosFoundations.js";

test("each network demonstration is deterministic, complete and isolated", () => {
  assert.ok(Object.keys(networkDemos).length >= 45);
  for (const [id, model] of Object.entries(networkDemos)) {
    assert.match(id, /^n\d+-\d+$/);
    assert.ok(model.title && model.why && model.analogy, id);
    assert.ok(model.nodes.length >= 2 && model.nodes.length <= 5, id);
    assert.ok(
      new Set(model.nodes.map((x) => x.id)).size === model.nodes.length,
      id + " duplicate nodes",
    );
    assert.ok(
      model.params.length > 0,
      id + " must let the learner change an assumption",
    );
    assert.equal(typeof model.build, "function", id);
    assert.ok(model.challenge?.hints?.length >= 3, id + " progressive help");
    const values = defaultParameters(model);
    const first = model.build(values),
      again = model.build(values);
    assert.ok(first.steps.length >= 2, id + " steps");
    assert.deepEqual(first, again, id + " deterministic");
    assert.ok(first.summary, id + " summary");
    assert.ok(
      model.challenge.options.length >= 2 &&
        model.challenge.correct < model.challenge.options.length,
      id + " challenge",
    );
    const ids = new Set(model.nodes.map((x) => x.id));
    for (const step of first.steps) {
      assert.ok(step.title && step.explain, id + " step text");
      if (step.from) assert.ok(ids.has(step.from), id + " source " + step.from);
      if (step.to) assert.ok(ids.has(step.to), id + " destination " + step.to);
      for (const active of step.active ?? [])
        assert.ok(ids.has(active), id + " active " + active);
    }
    for (const param of model.params) {
      assert.ok(
        param.options.some((o) => o.value === param.default),
        id + " invalid default " + param.id,
      );
      assert.equal(
        new Set(param.options.map((o) => o.value)).size,
        param.options.length,
        id + " duplicate option",
      );
      for (const option of param.options) {
        const changed = model.build({ ...values, [param.id]: option.value });
        assert.ok(
          changed.steps.length >= 2,
          id + " empty scenario " + param.id + ":" + option.value,
        );
      }
    }
    const positions = diagramPositions(model.nodes);
    assert.equal(Object.keys(positions).length, model.nodes.length);
    for (const [x, y] of Object.values(positions))
      assert.ok(x > 0 && x < 100 && y > 0 && y < 100);
  }
});

test("packet marker stays between devices and message edges omit internal panels", () => {
  const start = [20, 50],
    end = [80, 50];
  assert.deepEqual(packetPosition(start, end, -1), [31.4, 50]);
  assert.deepEqual(packetPosition(start, end, 100), [68.6, 50]);
  assert.deepEqual(
    messageEdges([
      { from: "a", to: "b" },
      { from: "b", to: "a" },
      { active: ["a"] },
      { from: "a", to: "a" },
    ]),
    [["a", "b"]],
  );
});

test("network calculations use longest prefix and correct /26 boundaries", () => {
  assert.deepEqual(ipv4Block("192.0.2.77", 26), {
    network: "192.0.2.64",
    broadcast: "192.0.2.127",
    mask: "255.255.255.192",
    size: 64,
    hosts: 62,
    firstHost: "192.0.2.65",
    lastHost: "192.0.2.126",
  });
  assert.equal(
    chooseRoute("198.51.100.160", [
      { net: "198.51.100.0", p: 24, next: "A" },
      { net: "198.51.100.128", p: 25, next: "B" },
      { net: "0.0.0.0", p: 0, next: "C" },
    ]).next,
    "B",
  );
});
