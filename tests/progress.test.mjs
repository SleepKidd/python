import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  validate,
  readProgress,
  isMastered,
  mistakePatch,
  STORAGE_KEY,
  RECOVERY_KEY,
} from "../src/progress.js";
test("v1 export migrates without removing old progress", () => {
  const v1 = fresh();
  v1.version = 1;
  delete v1.stdin;
  delete v1.review;
  delete v1.quiz;
  v1.done["a0-0"] = true;
  v1.code["a0-0_0"] = "print(11)";
  const v2 = validate(v1);
  assert.equal(v2.version, 2);
  assert.equal(v2.done["a0-0"], true);
  assert.equal(v2.code["a0-0_0"], "print(11)");
  assert.deepEqual(v2.stdin, {});
});
test("reject malformed import including arrays and primitive maps", () => {
  for (const patch of [
    { done: [] },
    { font: 1000 },
    { history: [1] },
    { code: { x: 1 } },
    { errors: { x: -1 } },
    { quiz: { x: 120 } },
    { version: 9 },
    { theme: "purple" },
    { review: [{}] },
  ])
    assert.throws(() => validate({ ...fresh(), ...patch }));
});
test("reject unsafe keys", () =>
  assert.throws(() =>
    validate({ ...fresh(), done: JSON.parse('{"__proto__":true}') }),
  ));
test("damaged local JSON retains original and makes fresh progress usable", () => {
  const backing = new Map([[STORAGE_KEY, "{broken"]]);
  const storage = {
    getItem: (k) => backing.get(k),
    setItem: (k, v) => backing.set(k, v),
  };
  const r = readProgress(storage);
  assert.equal(r.data.version, 2);
  assert.ok(r.warning);
  assert.equal(backing.get(STORAGE_KEY), "{broken");
  assert.equal(backing.get(RECOVERY_KEY), "{broken");
});
test("unavailable storage is nonfatal", () =>
  assert.ok(
    readProgress({
      getItem() {
        throw Error("denied");
      },
    }).warning,
  ));
test("read status is not mastery; quiz and every task are required", () => {
  const d = fresh(),
    l = { id: "a0-0", count: 2 };
  d.done[l.id] = true;
  assert.equal(isMastered(d, l), false);
  d.quiz[l.id] = 100;
  d.solved["a0-0_0"] = true;
  assert.equal(isMastered(d, l), false);
  d.solved["a0-0_1"] = true;
  assert.equal(isMastered(d, l), true);
  d.quiz[l.id] = 66;
  assert.equal(isMastered(d, l), false);
});
test("error review stores specific task and limits history", () => {
  let d = fresh();
  for (let i = 0; i < 260; i++)
    d = { ...d, ...mistakePatch(d, "a0-0", "task", i, "problem", i) };
  assert.equal(d.errors["a0-0"], 260);
  assert.equal(d.review.length, 250);
  assert.equal(d.review[0].item, 259);
  assert.deepEqual(validate(d).review, d.review);
});
