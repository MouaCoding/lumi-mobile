const mockInvoke = jest.fn();
const mockInsert = jest.fn().mockResolvedValue({ error: null });

jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: () =>
        Promise.resolve({ data: { session: { access_token: "token", user: { id: "u1" } } } }),
      getUser: () => Promise.resolve({ data: { user: { id: "u1" } } }),
    },
    functions: { invoke: (...args: unknown[]) => mockInvoke(...args) },
    from: () => ({ insert: mockInsert }),
  },
}));

import { sendTestNotification } from "../services/notificationService";

beforeEach(() => {
  mockInvoke.mockReset();
  mockInsert.mockClear();
});

describe("sendTestNotification", () => {
  // Only the backend function sends pushes. Adding a row just fills the inbox.
  it("has the backend send it", async () => {
    mockInvoke.mockResolvedValue({ data: { success: true }, error: null });
    await expect(sendTestNotification(["push"])).resolves.toBe("sent");
    expect(mockInvoke).toHaveBeenCalledWith(
      "send-notification",
      expect.objectContaining({ body: expect.objectContaining({ userId: "u1", channels: ["push"] }) }),
    );
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("reports quiet hours", async () => {
    mockInvoke.mockResolvedValue({ data: { deferred: true }, error: null });
    await expect(sendTestNotification(["push"])).resolves.toBe("deferred");
  });

  it("fails when the backend does", async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error("500") });
    await expect(sendTestNotification(["push"])).rejects.toThrow("500");
  });
});
