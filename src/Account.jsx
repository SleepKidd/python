import React, { useState } from "react";
import {
  useAccount,
  accountsConfigured,
  authenticate,
  signOut,
  retrySync,
  useServerCopy,
  importGuestProgress,
} from "./account.js";
import { useData } from "./store.js";
const statuses = {
  guest: "Гостевой режим: прогресс хранится на этом устройстве",
  loading: "Загрузка прогресса аккаунта…",
  pending: "Изменения ожидают отправки",
  saving: "Сохраняем прогресс…",
  synced: "Прогресс синхронизирован",
  conflict: "Найдены разные версии прогресса",
  error: "Синхронизация требует внимания",
};
export function AccountStatus() {
  const account = useAccount();
  if (!accountsConfigured || !account.user) return null;
  return (
    <div className="notice" role="status">
      <a href="#/account">{statuses[account.status]}</a>
      {account.message && <span> · {account.message}</span>}
    </div>
  );
}
export default function Account() {
  const account = useAccount(),
    data = useData();
  const [mode, setMode] = useState("login"),
    [username, setUsername] = useState("");
  const [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function action(fn) {
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(e.message || "Не удалось выполнить действие.");
    } finally {
      setBusy(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    await action(async () => {
      if (mode === "register" && password !== confirmation)
        throw new Error("Пароли не совпадают.");
      await authenticate(mode, username, password);
      setPassword("");
      setConfirmation("");
    });
  }
  if (!accountsConfigured)
    return (
      <section className="card">
        <h2>Учись в гостевом режиме</h2>
        <p>
          Регистрация ещё готовится. Твой прогресс сохраняется в этом браузере;
          резервную копию можно скачать в настройках.
        </p>
        <a href="#/settings">Открыть настройки</a>
      </section>
    );
  return (
    <section className="card account-panel">
      {account.user ? (
        <>
          <h2>
            {account.user.user_metadata?.username ||
              account.user.email?.split("@")[0] ||
              "Мой аккаунт"}
          </h2>
          <p role="status">{statuses[account.status]}</p>
          {account.message && <p role="alert">{account.message}</p>}
          <p>
            Решено задач: {Object.values(data.solved).filter(Boolean).length}.
            Закладок: {Object.values(data.stars).filter(Boolean).length}.
          </p>
          <div className="row account-actions">
            <button
              disabled={busy || ["saving", "loading"].includes(account.status)}
              onClick={() => action(retrySync)}
            >
              Синхронизировать
            </button>
            <button
              disabled={busy || account.status !== "synced"}
              onClick={() => {
                if (
                  confirm(
                    "Заменить прогресс аккаунта гостевым прогрессом этого браузера? Текущая копия останется в локальной резервной копии.",
                  )
                )
                  action(importGuestProgress);
              }}
            >
              Перенести гостевой прогресс
            </button>
            <button
              disabled={busy || account.status === "saving"}
              onClick={() => {
                if (
                  account.status !== "synced" &&
                  !confirm(
                    "Есть несинхронизированные данные. Они останутся в сохранении этого аккаунта на устройстве. Выйти?",
                  )
                )
                  return;
                action(async () => {
                  await signOut();
                  setMode("login");
                  setUsername("");
                  setPassword("");
                  setConfirmation("");
                });
              }}
            >
              Выйти
            </button>
          </div>
          {account.status === "conflict" && (
            <p>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Загрузить серверную версию? Местная версия будет сохранена как резервная копия на этом устройстве.",
                    )
                  )
                    action(useServerCopy);
                }}
              >
                Загрузить серверную версию
              </button>
            </p>
          )}
          <p>
            На общем компьютере выходи из аккаунта после занятий. Перед очисткой
            браузера дождись статуса «Прогресс синхронизирован».
          </p>
          <a href="#/settings">Экспорт и импорт прогресса</a>
        </>
      ) : (
        <>
          <h2>{mode === "login" ? "Вход в Контур" : "Создать аккаунт"}</h2>
          <p>
            Войди на другом устройстве, чтобы продолжить обучение с сохранённым
            прогрессом.
          </p>
          <form onSubmit={submit} className="account-form">
            <label>
              Имя пользователя
              <input
                required
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9_]{3,32}"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </label>
            <small>
              3–32 латинские буквы, цифры или _. Регистр не учитывается.
            </small>
            <label>
              Пароль
              <input
                required
                type="password"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                minLength={12}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {mode === "register" && (
              <>
                <label>
                  Повтори пароль
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={128}
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                </label>
                <p>
                  Почта не нужна. Сохрани имя и пароль в надёжном месте:
                  восстановить забытый пароль через письмо не получится. Не
                  используй пароль от других сайтов.
                </p>
              </>
            )}
            <button className="primary" disabled={busy || account.busy}>
              {busy
                ? "Подожди…"
                : mode === "login"
                  ? "Войти"
                  : "Зарегистрироваться"}
            </button>
          </form>
          <p>
            <button
              disabled={busy}
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
                setPassword("");
                setConfirmation("");
              }}
            >
              {mode === "login"
                ? "Создать аккаунт"
                : "Уже есть аккаунт — войти"}
            </button>
          </p>
          <p>
            Гостевой прогресс останется на устройстве. После входа его можно
            отдельно перенести в аккаунт.
          </p>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
