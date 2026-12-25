// A single editor owns at most one disposable Worker. Timer and Worker identity
// are checked together so stale events cannot complete a later run.
export const LOAD_TIMEOUT = 60_000;
export const RUN_TIMEOUT = 8_000;

const stringMap = (value) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length <= 25 &&
  Object.values(value).every((item) => typeof item === "string");
function detailedMeta(meta) {
  return (
    (meta.lists === undefined ||
      (meta.lists !== null &&
        typeof meta.lists === "object" &&
        !Array.isArray(meta.lists) &&
        Object.keys(meta.lists).length <= 25 &&
        Object.values(meta.lists).every(
          (list) =>
            list &&
            Number.isInteger(list.length) &&
            list.length >= 0 &&
            Array.isArray(list.items) &&
            list.items.length <= 16 &&
            list.items.length <= list.length &&
            list.items.every((item) => typeof item === "string") &&
            (list.objectId === null || typeof list.objectId === "string"),
        ))) &&
    (meta.stack === undefined ||
      (Array.isArray(meta.stack) &&
        meta.stack.length <= 20 &&
        meta.stack.every(
          (frame) =>
            frame &&
            Number.isInteger(frame.frameId) &&
            frame.frameId > 0 &&
            typeof frame.name === "string" &&
            Number.isInteger(frame.line) &&
            stringMap(frame.args),
        ))) &&
    (meta.args === undefined || stringMap(meta.args)) &&
    (meta.returnValue === undefined || typeof meta.returnValue === "string")
  );
}

function validStep(step) {
  return (
    Array.isArray(step) &&
    (step.length === 4 ||
      (step.length === 5 &&
        step[4] !== null &&
        typeof step[4] === "object" &&
        !Array.isArray(step[4]) &&
        Number.isInteger(step[4].frameId) &&
        step[4].frameId > 0 &&
        typeof step[4].scope === "string" &&
        step[4].scope.length <= 128 &&
        detailedMeta(step[4]))) &&
    Number.isInteger(step[0]) &&
    step[0] >= 0 &&
    step[1] !== null &&
    typeof step[1] === "object" &&
    !Array.isArray(step[1]) &&
    Object.values(step[1]).every((v) => typeof v === "string") &&
    typeof step[2] === "string" &&
    ["call", "line", "return"].includes(step[3])
  );
}

export function createWorkerSession({
  openWorker,
  schedule = setTimeout,
  unschedule = clearTimeout,
  loadTimeout = LOAD_TIMEOUT,
  runTimeout = RUN_TIMEOUT,
}) {
  let current = null;

  function dispose(session) {
    if (current !== session) return false;
    current = null;
    unschedule(session.timer);
    if (session.worker) {
      session.worker.onmessage = null;
      session.worker.onerror = null;
      session.worker.onmessageerror = null;
      session.worker.terminate();
    }
    return true;
  }

  function start(payload, callbacks) {
    if (current) return false;
    const session = { worker: null, timer: null, executing: false };
    current = session;
    const fail = (message, kind = "worker") => {
      if (dispose(session)) callbacks.failure(message, kind);
    };
    function deadline(ms, message, kind) {
      unschedule(session.timer);
      const token = (session.deadline = Symbol());
      session.timer = schedule(() => {
        if (session.deadline === token) fail(message, kind);
      }, ms);
    }
    try {
      const worker = (session.worker = openWorker());
      deadline(
        loadTimeout,
        "Не удалось загрузить Python за минуту.",
        "load-timeout",
      );
      worker.onerror = (error) =>
        fail("Ошибка Worker. " + (error.message || "Неизвестная ошибка"));
      worker.onmessageerror = () => fail("Не удалось прочитать ответ Python.");
      worker.onmessage = ({ data }) => {
        if (current !== session) return;
        if (data?.ready === true && !session.executing) {
          session.executing = true;
          deadline(
            runTimeout,
            "Превышено 8 секунд. Проверь условие выхода из цикла.",
            "run-timeout",
          );
          callbacks.ready();
          return;
        }
        if (data?.ready === true) return;
        if (data?.failure) {
          fail(String(data.failure));
          return;
        }
        const results = data?.results;
        if (
          !session.executing ||
          !Array.isArray(results) ||
          results.length !== payload.inputs.length ||
          results.some(
            (result) =>
              !result ||
              typeof result.out !== "string" ||
              typeof result.error !== "string" ||
              (result.rawOut !== undefined &&
                typeof result.rawOut !== "string") ||
              !Array.isArray(result.steps) ||
              result.steps.length > 300 ||
              !result.steps.every(validStep),
          )
        ) {
          fail("Некорректный ответ Python. Повтори запуск.");
          return;
        }
        if (dispose(session)) callbacks.results(results);
      };
      worker.postMessage(payload);
    } catch (error) {
      fail("Не удалось запустить Python. " + String(error));
    }
    return true;
  }
  return {
    start,
    get active() {
      return current !== null;
    },
    stop() {
      return current ? dispose(current) : false;
    },
  };
}

// Check the actual outputs for every supplied test. Reference programs in the
// catalogue use rstrip(); accept equivalent trailing whitespace, not different
// internal whitespace or prompts. Empty or incomplete tests are never success.
export function compareTests(results, inputs, outputs) {
  if (
    !Array.isArray(results) ||
    !Array.isArray(inputs) ||
    !Array.isArray(outputs) ||
    !inputs.length ||
    results.length !== inputs.length ||
    outputs.length !== inputs.length
  ) {
    return { kind: "invalid" };
  }
  for (let i = 0; i < inputs.length; i++) {
    if (results[i].error) return { kind: "error", index: i };
    if (
      typeof outputs[i] !== "string" ||
      results[i].out.trimEnd() !== outputs[i].trimEnd()
    )
      return { kind: "mismatch", index: i };
  }
  return { kind: "passed" };
}
