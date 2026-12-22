import assert from "node:assert/strict";
import test from "node:test";
import {
  createWorkerSession,
  compareTests,
  LOAD_TIMEOUT,
  RUN_TIMEOUT,
} from "../src/editorSession.js";

function fixture() {
  const workers = [],
    timers = [],
    events = [];
  const session = createWorkerSession({
    openWorker() {
      const worker = {
        postMessage(payload) {
          this.payload = payload;
        },
        terminate() {
          this.terminated = true;
        },
      };
      workers.push(worker);
      return worker;
    },
    schedule(fn, ms) {
      const timer = { fn, ms };
      timers.push(timer);
      return timer;
    },
    unschedule(timer) {
      if (timer) timer.cleared = true;
    },
  });
  const payload = { code: "print(1)", inputs: [""], trace: false };
  const callbacks = {
    ready: () => events.push(["ready"]),
    failure: (message, kind) => events.push(["failure", message, kind]),
    results: (results) => events.push(["results", results]),
  };
  const start = () => session.start(payload, callbacks);
  return { workers, timers, events, session, start, payload };
}
const result = (out, error = "") => ({ out, error, steps: [] });

test("double run is rejected, ready changes deadline, successful run disposes worker", () => {
  const f = fixture();
  assert.equal(f.start(), true);
  assert.equal(f.start(), false);
  assert.equal(f.workers.length, 1);
  assert.deepEqual(f.workers[0].payload, f.payload);
  assert.equal(f.timers[0].ms, LOAD_TIMEOUT);
  f.workers[0].onmessage({ data: { ready: true } });
  assert.equal(f.timers[0].cleared, true);
  assert.equal(f.timers[1].ms, RUN_TIMEOUT);
  f.timers[0].fn(); // Simulate an already queued loading timeout.
  assert.equal(f.session.active, true);
  f.workers[0].onmessage({ data: { ready: true } });
  assert.equal(f.timers.length, 2);
  const results = [result("1\n")];
  f.workers[0].onmessage({ data: { results } });
  assert.deepEqual(f.events, [["ready"], ["results", results]]);
  assert.equal(f.session.active, false);
  assert.equal(f.workers[0].terminated, true);
  assert.equal(f.timers[1].cleared, true);
});

test("stop protects subsequent runs from stale messages, errors and timers", () => {
  const f = fixture();
  f.start();
  const lateMessage = f.workers[0].onmessage;
  const lateError = f.workers[0].onerror;
  f.workers[0].onmessage({ data: { ready: true } });
  assert.equal(f.session.stop(), true);
  assert.equal(f.session.stop(), false);
  assert.equal(f.start(), true);
  lateMessage({ data: { results: [result("out")] } });
  lateError({ message: "late error" });
  f.timers[1].fn();
  assert.equal(f.session.active, true);
  assert.equal(f.workers[1].terminated, undefined);
  assert.deepEqual(f.events, [["ready"]]);
  f.workers[1].onmessage({ data: { ready: true } });
  f.timers.at(-1).fn();
  assert.equal(f.events.at(-1)[2], "run-timeout");
  assert.equal(f.session.active, false);
  assert.equal(f.workers[1].terminated, true);
});

test("initialization deadline terminates worker and distinguishes load failure", () => {
  const f = fixture();
  f.start();
  f.timers[0].fn();
  assert.equal(f.events[0][2], "load-timeout");
  assert.equal(f.workers[0].terminated, true);
  assert.equal(f.session.active, false);
});

test("invalid messages never complete as success", () => {
  for (const bad of [
    null,
    { results: [] },
    { results: [null] },
    { results: [{ out: "1" }] },
    { results: [{ out: "1", error: "", steps: [[1, null, "", "line"]] }] },
    { results: [{ out: "1", error: "", rawOut: { text: "bad" }, steps: [] }] },
  ]) {
    const f = fixture();
    f.start();
    f.workers[0].onmessage({ data: { ready: true } });
    f.workers[0].onmessage({ data: bad });
    assert.equal(f.events.at(-1)[0], "failure");
    assert.equal(f.session.active, false);
  }
});

test("comparison executes all expected cases and accepts only equivalent output", () => {
  assert.deepEqual(
    compareTests(
      [result("one\n"), result("two  \n")],
      ["a", "b"],
      ["one", "two"],
    ),
    { kind: "passed" },
  );
  assert.deepEqual(
    compareTests([result("one"), result("BAD")], ["a", "b"], ["one", "two"]),
    { kind: "mismatch", index: 1 },
  );
  assert.deepEqual(
    compareTests(
      [result("one"), result("two", "ValueError")],
      ["a", "b"],
      ["one", "two"],
    ),
    { kind: "error", index: 1 },
  );
  assert.deepEqual(compareTests([result("one")], ["a", "b"], ["one", "two"]), {
    kind: "invalid",
  });
  assert.deepEqual(compareTests([], [], []), { kind: "invalid" });
  assert.deepEqual(compareTests([result("a  b")], [""], ["a b"]), {
    kind: "mismatch",
    index: 0,
  });
});
