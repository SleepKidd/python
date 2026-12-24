import { useSyncExternalStore } from "react";
import modules from "./catalog.json";
import {
  fresh,
  validate,
  readProgress,
  STORAGE_KEY,
  RECOVERY_KEY,
  isMastered,
  mistakePatch,
} from "./progress.js";
export { modules, isMastered };
export const lessons = modules.flatMap((m) => m.items),
  find = (id) => lessons.find((x) => x.id === id),
  course = (c) => lessons.filter((l) => l.c === c);
let initial = readProgress(localStorage);
export let state = initial.data;
export let storageWarning = initial.warning;
const subs = new Set(),
  listen = (f) => {
    subs.add(f);
    return () => subs.delete(f);
  };
export const useData = () => useSyncExternalStore(listen, () => state);
const notify = () => subs.forEach((f) => f());
let activeStorageKey = STORAGE_KEY;
const progressListeners = new Set();
export const onProgressChange = (listener) => {
  progressListeners.add(listener);
  return () => progressListeners.delete(listener);
};
const progressChanged = () =>
  progressListeners.forEach((listener) => listener(state));
export function selectProgressScope(key = STORAGE_KEY) {
  activeStorageKey = key;
  const scopedStorage = {
    getItem: (k) =>
      localStorage.getItem(k === STORAGE_KEY ? key : key + "-recovery"),
    setItem: (k, v) =>
      localStorage.setItem(k === STORAGE_KEY ? key : key + "-recovery", v),
  };
  const loaded = readProgress(scopedStorage);
  state = loaded.data;
  storageWarning = loaded.warning;
  notify();
}
export function acceptCloudProgress(raw) {
  const next = validate(raw);
  localStorage.setItem(activeStorageKey, JSON.stringify(next));
  state = next;
  storageWarning = "";
  notify();
}
export function save(p) {
  state = { ...state, ...p };
  try {
    localStorage.setItem(activeStorageKey, JSON.stringify(state));
  } catch {
    storageWarning =
      "Не удалось записать прогресс. Экспортируй данные из настроек, чтобы не потерять изменения.";
  }
  notify();
  progressChanged();
}
export const set = (k, id, v) => save({ [k]: { ...state[k], [id]: v } });
export const recordMistake = (lesson, kind, item, prompt) =>
  save(mistakePatch(state, lesson, kind, item, prompt));
export function restore(p = fresh()) {
  const next = validate(p);
  // A failed import must not replace the current in-memory or persisted progress.
  localStorage.setItem(activeStorageKey, JSON.stringify(next));
  state = next;
  storageWarning = "";
  notify();
  progressChanged();
}
export function recoveryCopy() {
  try {
    return localStorage.getItem(
      activeStorageKey === STORAGE_KEY
        ? RECOVERY_KEY
        : activeStorageKey + "-recovery",
    );
  } catch {
    return null;
  }
}
const cache = new Map();
export function load(id) {
  if (!cache.has(id))
    cache.set(
      id,
      fetch(import.meta.env.BASE_URL + "data/" + id + ".json")
        .then((r) => {
          if (!r.ok) throw Error("HTTP " + r.status);
          return r.json();
        })
        .catch((e) => {
          cache.delete(id);
          throw e;
        }),
    );
  return cache.get(id);
}
export const go = (path) => (location.hash = "/" + path);
