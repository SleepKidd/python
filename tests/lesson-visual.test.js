import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lessonVisual } from "../src/lessonVisualModel.js";

test("all 216 lesson maps preserve their own authored source and explanations", () => {
  const modules = JSON.parse(
    readFileSync(new URL("../src/catalog.json", import.meta.url), "utf8"),
  );
  const lessons = modules.flatMap((module) => module.items);
  const signatures = new Set();
  assert.equal(lessons.length, 216);
  for (const lesson of lessons) {
    const data = JSON.parse(
      readFileSync(
        new URL("../public/data/" + lesson.id + ".json", import.meta.url),
        "utf8",
      ),
    );
    const model = lessonVisual(lesson.title, lesson.c, data);
    assert.ok(model.title.includes(lesson.title), lesson.id);
    assert.equal(
      model.frames.map((frame) => frame.source).join("\n"),
      data[3],
      lesson.id,
    );
    assert.deepEqual(
      model.frames.map((frame) => frame.explanation),
      data[10].lines,
      lesson.id,
    );
    assert.ok(
      model.frames.every(
        (frame) =>
          typeof frame.explanation === "string" && frame.explanation.trim(),
      ),
      lesson.id,
    );
    assert.equal(model.alternate, data[10].example2, lesson.id);
    assert.ok(model.alternate && model.alternateExplanation, lesson.id);
    signatures.add(JSON.stringify([model.title, model.frames]));
  }
  assert.equal(signatures.size, 216);
});
