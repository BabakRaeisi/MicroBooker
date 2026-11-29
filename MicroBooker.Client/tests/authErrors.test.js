import { test } from "node:test";
import assert from "node:assert/strict";
import { authErrorMessage } from "../src/services/authErrors.js";

test("invalid credentials have one generic message for both missing account and wrong password", () => {
  for (const message of ["HTTP 401", "User not found", "Wrong password"]) {
    assert.equal(authErrorMessage({ status: 401, message }), "Incorrect email or password. Please try again.");
  }
});
test("registration failures do not expose backend details or confirm account existence", () => {
  assert.match(authErrorMessage({ status: 400, message: "Database constraint violation" }, "register"), /check your details/i);
  assert.doesNotMatch(authErrorMessage({ status: 409, message: "Email exists" }, "register"), /Email exists/);
});
test("role mismatch retains actionable guidance", () => {
  assert.match(authErrorMessage({ code: "PARTNER_REQUIRED" }), /restaurant partner account/);
  assert.match(authErrorMessage({ code: "CUSTOMER_REQUIRED" }), /diner account/);
});
test("malformed successful response never exposes token details", () => {
  assert.equal(authErrorMessage({ code: "INVALID_AUTH_RESPONSE", message: "JWT missing" }), "We couldn't complete your sign-in. Please try again later.");
});
test("rate limit, network and server failures are understandable", () => {
  assert.match(authErrorMessage({ status: 429 }), /Too many attempts/);
  assert.match(authErrorMessage(new TypeError("Failed to fetch")), /couldn't connect/);
  assert.match(authErrorMessage({ status: 503 }), /temporarily unavailable/);
});
test("unknown errors do not display internal exception messages", () => {
  assert.equal(authErrorMessage(new Error("Internal database error")), "We couldn't sign you in. Please try again later.");
});
