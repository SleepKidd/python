import test from "node:test";
import assert from "node:assert/strict";
import {
  simpleLiteral,
  exampleParameters,
  applyParameters,
} from "../src/inlinePythonModel.js";
test("inline inputs preserve code structure and replace only supported literal sites", () => {
  const source = "n = 3\nfor i in range(0, 3):\n    print(i)";
  const params = exampleParameters(source);
  assert.equal(
    applyParameters(source, params, { "line-0": "5", "range-1": "2" }),
    "n = 5\nfor i in range(2):\n    print(i)",
  );
  assert.equal(
    applyParameters(
      'for c in "AB":\n    print(c)',
      exampleParameters('for c in "AB":\n    print(c)'),
      { "sequence-0": '"XYZ"' },
    ),
    'for c in "XYZ":\n    print(c)',
  );
  assert.ok(simpleLiteral('[1, "two", False]'));
  const recursion = "print(total(3))";
  assert.equal(
    applyParameters(recursion, exampleParameters(recursion), { "args-0": "5" }),
    "print(total(5))",
  );
  assert.ok(!simpleLiteral("1; print(9)"));
  assert.throws(() => applyParameters(source, params, { "line-0": "f()" }));
});
