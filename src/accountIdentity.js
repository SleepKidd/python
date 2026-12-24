export function normalizeUsername(value) {
  const username = value.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,32}$/.test(username)) {
    throw new Error("Имя: 3–32 латинские буквы, цифры или знак _.");
  }
  return username;
}

export const accountEmail = (username) =>
  `${normalizeUsername(username)}@accounts.milos-roze.online`;

export function checkPassword(password) {
  if (password.length < 12 || password.length > 128) {
    throw new Error("Пароль должен содержать от 12 до 128 символов.");
  }
}
