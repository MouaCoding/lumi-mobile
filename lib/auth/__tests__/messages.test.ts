import { authErrorMessage, isValidEmail } from "../messages";

describe("isValidEmail", () => {
  it.each(["a@b.co", "  ada@example.com  ", "a+tag@mail.example.org"])("accepts %p", (e) => {
    expect(isValidEmail(e)).toBe(true);
  });
  it.each(["", "ada", "ada@", "ada@example", "a b@example.com"])("rejects %p", (e) => {
    expect(isValidEmail(e)).toBe(false);
  });
});

describe("authErrorMessage", () => {
  it.each([
    ["Network request failed", /connection/],
    ["Failed to fetch", /connection/],
    ["Invalid login credentials", /don't match/],
    ["User already registered", /Sign in instead/],
    ["Email rate limit exceeded", /Wait a minute/],
  ])("explains %p", (raw, expected) => {
    expect(authErrorMessage(new Error(raw))).toMatch(expected);
  });
  it("passes through messages it doesn't recognise", () => {
    expect(authErrorMessage(new Error("Signups are disabled"))).toBe("Signups are disabled");
  });
});
