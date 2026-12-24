import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeUsername,
  accountEmail,
  checkPassword,
} from "../src/accountIdentity.js";

test("one identity per case-insensitive username, no email entry or arbitrary domain", () => {
  assert.equal(normalizeUsername("  Student_12 "), "student_12");
  assert.equal(accountEmail("Student_12"), accountEmail("student_12"));
  assert.equal(
    accountEmail("student_12"),
    "student_12@accounts.milos-roze.online",
  );
  for (const name of [
    "",
    "ab",
    "a".repeat(33),
    "ivan@mail.ru",
    "user.name",
    "имя",
    "a b",
    "../admin",
  ]) {
    assert.throws(() => normalizeUsername(name));
  }
});

test("password length is checked without changing entered characters", () => {
  for (const password of ["", "short123", "x".repeat(129)])
    assert.throws(() => checkPassword(password));
  assert.doesNotThrow(() => checkPassword("длинный пароль 123"));
  assert.doesNotThrow(() => checkPassword("x".repeat(128)));
});
