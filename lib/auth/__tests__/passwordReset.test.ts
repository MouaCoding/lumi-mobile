const mockSteps: string[] = [];
const mockAuth = { session: null as object | null, setSessionError: null as Error | null };
const mockAlert = jest.fn();

jest.mock("expo-auth-session", () => ({ makeRedirectUri: ({ scheme, path }: Record<string, string>) => `${scheme}://${path}` }));
jest.mock("expo-crypto", () => ({
  CryptoDigestAlgorithm: { SHA256: "SHA-256" },
  digestStringAsync: async (_algorithm: string, text: string) => `hash of ${text.length}`,
}));
jest.mock("@/lib/dialog", () => ({ showAlert: (...args: unknown[]) => mockAlert(...args) }));
jest.mock("@/lib/auth/signOut", () => ({
  signOut: async (scope: string) => {
    mockSteps.push(`sign out ${scope}`);
    jest.requireActual("@/lib/store").useAppStore.getState().signOut();
  },
}));
jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: mockAuth.session } }),
      setSession: async (tokens: { access_token: string; refresh_token: string }) => {
        const { isChoosingPassword } = jest.requireActual("@/lib/store").useAppStore.getState();
        mockSteps.push(`session ${tokens.access_token} ${tokens.refresh_token}, choosing: ${isChoosingPassword}`);
        return { error: mockAuth.setSessionError };
      },
      resetPasswordForEmail: async (email: string, options: { redirectTo: string }) => {
        mockSteps.push(`email ${email} ${options.redirectTo}`);
        return { error: null };
      },
    },
  },
}));

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAppStore } from "@/lib/store";
import { redirectSystemPath } from "@/app/+native-intent";
import { openResetLink, sendResetLink } from "../passwordReset";

const LINK = "lumi://new-password#access_token=a.b/c&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery";

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSteps.length = 0;
  Object.assign(mockAuth, { session: null, setSessionError: null });
  mockAlert.mockReset();
  useAppStore.getState().signOut();
});

describe("password reset", () => {
  // Without an address of its own the link opens Supabase's Site URL, not the app.
  it("asks for a link that opens the app", async () => {
    await sendResetLink("ada@example.com");
    expect(mockSteps).toEqual(["email ada@example.com lumi://new-password"]);
  });

  // The other way round AuthGate opens the feed first.
  it("knows a password is being chosen before the session arrives", async () => {
    await openResetLink(LINK);
    expect(mockSteps).toEqual(["session a.b/c r, choosing: true"]);
    expect(useAppStore.getState().isChoosingPassword).toBe(true);
  });

  // Signing out everywhere would end the session in the link too.
  it("signs out whoever is signed in, on this phone only", async () => {
    mockAuth.session = {};
    await openResetLink(LINK);
    expect(mockSteps).toEqual(["sign out local", "session a.b/c r, choosing: true"]);
  });

  // Android starts the app with the same link again when it was closed meanwhile,
  // and iPhones can hand it over twice.
  it("opens a link once", async () => {
    await Promise.all([openResetLink(LINK), openResetLink(LINK)]);
    mockAuth.session = {};
    await openResetLink(LINK);
    expect(mockSteps).toEqual(["session a.b/c r, choosing: true"]);
  });

  it("explains a link that was used or is too old", async () => {
    mockAuth.session = {};
    await openResetLink("lumi://new-password#error=access_denied&error_code=otp_expired");
    expect(mockSteps).toEqual([]);
    expect(mockAlert).toHaveBeenCalledWith("warning", "That link doesn't work anymore", expect.any(String));
  });

  it("goes back to normal when the session is refused", async () => {
    mockAuth.setSessionError = new Error("Network request failed");
    await openResetLink(LINK);
    expect(useAppStore.getState().isChoosingPassword).toBe(false);
    expect(mockAlert).toHaveBeenCalledWith("danger", expect.any(String), expect.stringContaining("Check your connection"));
  });

  it("leaves other links alone", async () => {
    await openResetLink("lumi://digest/abc");
    await openResetLink("lumi://new-password");
    expect(mockSteps).toEqual([]);
    expect(mockAlert).not.toHaveBeenCalled();
  });

  // The router would keep the session from the link in its history.
  it("keeps the link away from the router", () => {
    expect(redirectSystemPath({ path: LINK, initial: true })).toBeNull();
    expect(redirectSystemPath({ path: "lumi://digest/abc", initial: true })).toBe("lumi://digest/abc");
  });
});
