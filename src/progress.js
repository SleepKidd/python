/** Pure, versioned progress schema. Existing v1 lesson identifiers remain valid. */
export const VERSION = 2;
export const STORAGE_KEY = "kontur-v1";
export const RECOVERY_KEY = STORAGE_KEY + "-recovery";
export const fresh = () => ({
  version: VERSION,
  theme: "dark",
  font: 16,
  motion: true,
  done: {},
  solved: {},
  stars: {},
  code: {},
  stdin: {},
  errors: {},
  exams: {},
  history: [],
  checks: {},
  last: "",
  spots: {},
  quiz: {},
  review: [],
});
const record = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const str = (v) => typeof v === "string";
const bool = (v) => typeof v === "boolean";
const integer = (v) => Number.isSafeInteger(v) && v >= 0;
const percent = (v) => integer(v) && v <= 100;
const safeKey = (k) =>
  k.length > 0 &&
  k.length <= 160 &&
  !["__proto__", "constructor", "prototype"].includes(k);
const mapRules = {
  done: bool,
  solved: bool,
  stars: bool,
  code: str,
  stdin: str,
  errors: integer,
  exams: percent,
  checks: bool,
  spots: (v) => Number.isFinite(v) && v >= 0,
  quiz: percent,
};
const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);
const fail = (field) => {
  throw new Error("Некорректное поле: " + field);
};
export function validate(raw, { partial = false } = {}) {
  if (!record(raw)) fail("данные");
  if (!(
    raw.version === 1 ||
    raw.version === VERSION ||
    (partial && raw.version === undefined)
  ))
    fail("version");
  const result = fresh();
  const old = raw.version !== VERSION;
  for (const [k, rule] of Object.entries(mapRules)) {
    if (!has(raw, k) && (partial || (old && ["stdin", "quiz"].includes(k))))
      continue;
    if (!record(raw[k]) || Object.keys(raw[k]).length > 15000) fail(k);
    const entries = Object.entries(raw[k]);
    if (
      entries.some(
        ([key, v]) =>
          !safeKey(key) || !rule(v) || (str(v) && v.length > 500000),
      )
    )
      fail(k);
    result[k] = Object.fromEntries(entries);
  }
  for (const [k, rule] of Object.entries({
    theme: (v) => ["auto", "light", "dark"].includes(v),
    font: (v) => integer(v) && v >= 12 && v <= 26,
    motion: bool,
    last: (v) => str(v) && v.length <= 160,
    history: (v) =>
      Array.isArray(v) &&
      v.length <= 100 &&
      v.every((x) => str(x) && x.length <= 160),
    review: (v) =>
      Array.isArray(v) &&
      v.length <= 250 &&
      v.every(
        (x) =>
          record(x) &&
          str(x.lesson) &&
          x.lesson.length <= 160 &&
          ["quiz", "task", "exam", "repair"].includes(x.kind) &&
          integer(x.item) &&
          integer(x.time) &&
          str(x.prompt) &&
          x.prompt.length <= 1000,
      ),
  })) {
    if (!has(raw, k) && (partial || (old && k === "review"))) continue;
    if (!rule(raw[k])) fail(k);
    result[k] = raw[k];
  }
  return result;
}
export function readProgress(storage) {
  let raw;
  try {
    raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { data: fresh(), warning: "" };
    return { data: validate(JSON.parse(raw), { partial: true }), warning: "" };
  } catch {
    // Preserve the damaged original once, never discard it silently.
    try {
      if (raw && !storage.getItem(RECOVERY_KEY))
        storage.setItem(RECOVERY_KEY, raw);
    } catch {
      /* browser storage may be inaccessible */
    }
    return {
      data: fresh(),
      warning:
        "Не удалось прочитать сохранение. Оригинал не изменён; открой настройки для восстановления.",
    };
  }
}
export function isMastered(data, lesson) {
  return (
    (data.quiz[lesson.id] ?? 0) >= 80 &&
    Array.from(
      { length: lesson.count },
      (_, i) => data.solved[lesson.id + "_" + i] === true,
    ).every(Boolean)
  );
}
export function mistakePatch(
  data,
  lesson,
  kind,
  item,
  prompt = "",
  time = Date.now(),
) {
  const entry = {
    lesson,
    kind,
    item,
    time,
    prompt: String(prompt).slice(0, 1000),
  };
  return {
    errors: { ...data.errors, [lesson]: (data.errors[lesson] || 0) + 1 },
    review: [entry, ...data.review].slice(0, 250),
  };
}
