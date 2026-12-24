import { describe, expect, it } from "vitest";
import {
  buildCallbackUrl,
  buildRecoveryCallbackUrl,
  mapCallbackError,
  mapSignInError,
  mapSignUpError,
  validateEmail,
  validateNewPassword,
} from "./auth-helpers";

describe("auth helpers", () => {
  it("builds callback URLs pointing to /auth/callback", () => {
    expect(buildCallbackUrl("https://jurisforge.ph", "/")).toBe(
      "https://jurisforge.ph/auth/callback"
    );
    expect(buildCallbackUrl("https://jurisforge.ph", "/settings")).toBe(
      "https://jurisforge.ph/auth/callback?next=%2Fsettings"
    );
    expect(buildRecoveryCallbackUrl("https://jurisforge.ph")).toBe(
      "https://jurisforge.ph/auth/callback?type=recovery"
    );
  });

  it("does not reveal whether an account exists on sign-in or sign-up", () => {
    const signInMsg = mapSignInError({
      message: "Invalid login credentials",
    });
    expect(signInMsg.toLowerCase()).toContain("email or password is incorrect");
    expect(signInMsg.toLowerCase()).not.toContain("no account");

    // Returning null tells SignupForm to display the generic Check your email panel.
    expect(mapSignUpError({ message: "User already registered" })).toBeNull();
    expect(mapSignUpError({ code: "user_already_exists" })).toBeNull();
  });

  it("maps callback errors into student-safe copy", () => {
    expect(mapCallbackError("auth_denied")).toContain("cancelled");
    expect(mapCallbackError("recovery_failed")).toContain("reset link");
    expect(mapCallbackError(null)).toBeNull();
  });

  it("validates email and minimum 8 character password", () => {
    expect(validateEmail("")).not.toBeNull();
    expect(validateEmail("not-an-email")).not.toBeNull();
    expect(validateEmail("student@law.edu.ph")).toBeNull();

    expect(validateNewPassword("short7")).not.toBeNull();
    expect(validateNewPassword("valid888")).toBeNull();
  });
});
