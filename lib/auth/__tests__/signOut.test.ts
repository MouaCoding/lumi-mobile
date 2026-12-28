const mockSteps: string[] = [];
const mockInvoke = jest.fn();

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: { access_token: "token" } } }),
      signOut: ({ scope }: { scope: string }) => {
        mockSteps.push(`sign out ${scope}`);
        return Promise.resolve({ error: null });
      },
    },
    functions: {
      invoke: (...args: unknown[]) => {
        mockSteps.push("remove push token");
        return mockInvoke(...args);
      },
    },
  },
}));

import { signOut } from "../signOut";

beforeEach(() => {
  mockSteps.length = 0;
  mockInvoke.mockReset();
});

describe("signOut", () => {
  // The other way round the backend refuses, and the phone keeps getting the
  // notifications of whoever signed out.
  it("removes the push token while there is still a session", async () => {
    mockInvoke.mockResolvedValue({ error: null });
    await signOut();
    expect(mockSteps).toEqual(["remove push token", "sign out global"]);
    expect(mockInvoke).toHaveBeenCalledWith(
      "register-device-token",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("signs out even when the token can't be removed", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    mockInvoke.mockResolvedValue({ error: new Error("offline") });
    await signOut();
    expect(mockSteps).toContain("sign out global");
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
