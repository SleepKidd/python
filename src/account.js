import { createClient } from "@supabase/supabase-js";
import { accountConfig } from "./accountConfig.js";
import { useSyncExternalStore } from "react";
import {
  accountEmail,
  normalizeUsername,
  checkPassword,
} from "./accountIdentity.js";
import { STORAGE_KEY, validate } from "./progress.js";
import {
  state as progress,
  selectProgressScope,
  acceptCloudProgress,
  onProgressChange,
  restore,
} from "./store.js";

const url = import.meta.env.VITE_SUPABASE_URL || accountConfig.url;
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || accountConfig.publishableKey;
export const accountsConfigured = Boolean(url && key);
const client = accountsConfigured ? createClient(url, key) : null;
let account = { user: null, status: "guest", message: "", busy: false };
const listeners = new Set();
function update(patch) {
  account = { ...account, ...patch };
  listeners.forEach((listener) => listener());
}
export const useAccount = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => account,
  );
let generation = 0;
let revision = 0;
let ready = false;
let dirty = false;
let saving = false;
let timer;
let observedUser = null;
const metaKey = (id) => `kontur-cloud-meta:${id}`;
const scopeKey = (id) => `kontur-account:${id}`;
function metadata(id) {
  try {
    return JSON.parse(localStorage.getItem(metaKey(id)) || "{}");
  } catch {
    return {};
  }
}
function remember(id, pending) {
  localStorage.setItem(metaKey(id), JSON.stringify({ revision, pending }));
}
const conflictMessage =
  "На другом устройстве появился новый прогресс. Местная копия сохранена. Загрузи серверную копию или сначала экспортируй местную в настройках.";

async function loadUser(user) {
  const epoch = ++generation;
  clearTimeout(timer);
  ready = false;
  saving = false;
  observedUser = user?.id || null;
  dirty = false;
  if (!user) {
    selectProgressScope();
    update({ user: null, status: "guest", busy: false, message: "" });
    return;
  }
  const saved = metadata(user.id);
  dirty = Boolean(saved.pending);
  revision = Number.isSafeInteger(saved.revision) ? saved.revision : 0;
  selectProgressScope(scopeKey(user.id));
  update({ user, status: "loading", busy: false, message: "" });
  try {
    const { data, error } = await client
      .from("user_progress")
      .select("data, revision")
      .eq("user_id", user.id)
      .maybeSingle();
    if (epoch !== generation) return;
    if (error) throw error;
    const serverRevision = data?.revision || 0;
    if (dirty && revision !== serverRevision) {
      update({ status: "conflict", message: conflictMessage });
      return;
    }
    revision = serverRevision;
    if (!dirty && data) acceptCloudProgress(data.data);
    ready = true;
    remember(user.id, dirty);
    update({ status: dirty ? "pending" : "synced", message: "" });
    if (dirty) schedule();
  } catch {
    if (epoch === generation)
      update({
        status: "error",
        message:
          "Не удалось загрузить прогресс. Местная копия доступна; проверь подключение и повтори синхронизацию.",
      });
  }
}

function schedule() {
  clearTimeout(timer);
  if (ready) timer = setTimeout(flush, 1500);
}
async function flush() {
  const user = account.user;
  if (!user || !ready || !dirty || saving) return;
  const epoch = generation;
  const snapshot = validate(progress);
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > 2_000_000) {
    update({
      status: "error",
      message:
        "Сохранение превышает 2 МБ. Экспортируй данные и сократи большие черновики.",
    });
    return;
  }
  saving = true;
  dirty = false;
  update({ status: "saving", message: "" });
  try {
    let result;
    if (revision === 0) {
      result = await client
        .from("user_progress")
        .insert({ user_id: user.id, data: snapshot, revision: 1 })
        .select("revision")
        .single();
    } else {
      result = await client
        .from("user_progress")
        .update({ data: snapshot, revision: revision + 1 })
        .eq("user_id", user.id)
        .eq("revision", revision)
        .select("revision")
        .maybeSingle();
    }
    if (epoch !== generation) return;
    if (result.error?.code === "23505" || (!result.error && !result.data)) {
      ready = false;
      dirty = true;
      remember(user.id, true);
      update({ status: "conflict", message: conflictMessage });
      return;
    }
    if (result.error) throw result.error;
    revision = result.data.revision;
    remember(user.id, dirty);
    update({ status: dirty ? "pending" : "synced", message: "" });
  } catch {
    if (epoch !== generation) return;
    dirty = true;
    remember(user.id, true);
    update({
      status: "error",
      message:
        "Изменения сохранены на устройстве. Сервер недоступен; повтори синхронизацию после восстановления связи.",
    });
  } finally {
    if (epoch === generation) {
      saving = false;
      if (dirty && account.status !== "error" && ready) schedule();
    }
  }
}

onProgressChange(() => {
  if (!account.user) return;
  dirty = true;
  try {
    remember(account.user.id, true);
  } catch {
    update({
      status: "error",
      message:
        "Не удалось сохранить очередь синхронизации. Экспортируй прогресс.",
    });
    return;
  }
  if (ready && !saving) update({ status: "pending", message: "" });
  schedule();
});

export async function authenticate(mode, username, password) {
  if (!client) throw new Error("Регистрация пока не подключена.");
  username = normalizeUsername(username);
  checkPassword(password);
  update({ busy: true, message: "" });
  try {
    const credentials = { email: accountEmail(username), password };
    const { data, error } =
      mode === "register"
        ? await client.auth.signUp({
            ...credentials,
            options: { data: { username } },
          })
        : await client.auth.signInWithPassword(credentials);
    if (error) {
      if (mode === "register" && error.code === "user_already_exists")
        throw new Error("Это имя уже занято.");
      if (error.status === 429)
        throw new Error("Слишком много попыток. Подожди и попробуй позже.");
      throw new Error(
        mode === "register"
          ? "Не удалось зарегистрироваться. Имя может быть занято; попробуй другое или повтори позже."
          : "Не удалось войти. Проверь имя и пароль.",
      );
    }
    if (!data.session)
      throw new Error(
        "Вход ещё не доступен: администратору нужно отключить подтверждение email для регистрации по имени.",
      );
  } finally {
    update({ busy: false });
  }
}
export async function signOut() {
  if (saving) throw new Error("Дождись завершения сохранения.");
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) throw new Error("Не удалось выйти. Попробуй ещё раз.");
}
export async function retrySync() {
  if (account.user) await loadUser(account.user);
}
export async function useServerCopy() {
  if (!account.user) return;
  const id = account.user.id;
  localStorage.setItem(
    `kontur-before-cloud-reload:${id}`,
    JSON.stringify(progress),
  );
  localStorage.setItem(
    metaKey(id),
    JSON.stringify({ revision, pending: false }),
  );
  await loadUser(account.user);
}
export function importGuestProgress() {
  if (!account.user || !ready || saving)
    throw new Error("Дождись загрузки серверного прогресса.");
  const guest = localStorage.getItem(STORAGE_KEY);
  if (!guest) throw new Error("Гостевой прогресс в этом браузере не найден.");
  localStorage.setItem(
    `kontur-before-guest-import:${account.user.id}`,
    JSON.stringify(progress),
  );
  restore(validate(JSON.parse(guest), { partial: true }));
}

if (client) {
  client.auth.onAuthStateChange((_event, session) => {
    const id = session?.user?.id || null;
    if (id !== observedUser || _event === "INITIAL_SESSION") {
      setTimeout(() => {
        loadUser(session?.user || null).catch(() =>
          update({
            status: "error",
            message: "Не удалось открыть сохранение аккаунта.",
          }),
        );
      }, 0);
    }
  });
  window.addEventListener("online", () => {
    if (account.user && account.status !== "conflict") retrySync();
  });
  window.addEventListener("beforeunload", (event) => {
    if (account.user && (dirty || saving)) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
}
