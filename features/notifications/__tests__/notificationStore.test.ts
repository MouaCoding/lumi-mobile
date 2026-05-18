import { useNotificationStore } from "../stores/notificationStore";
import type { AppNotification } from "../types";

function makeNotification(id = "n1"): AppNotification {
  return {
    id,
    user_id: "u1",
    type: "daily_digest_ready",
    title: "Test",
    body: "Body",
    data: {},
    priority: "normal",
    delivery_channels: ["in_app"],
    read: false,
    read_at: null,
    created_at: new Date().toISOString(),
  };
}

beforeEach(() => {
  useNotificationStore.setState({
    unreadCount: 0,
    hasPermission: false,
    permissionChecked: false,
    bannerQueue: [],
    lastSeenNotificationId: null,
  });
});

describe("useNotificationStore", () => {
  it("increments and decrements unread count correctly", () => {
    const s = useNotificationStore.getState();

    s.setUnreadCount(5);
    expect(useNotificationStore.getState().unreadCount).toBe(5);

    s.incrementUnread();
    expect(useNotificationStore.getState().unreadCount).toBe(6);

    s.decrementUnread(2);
    expect(useNotificationStore.getState().unreadCount).toBe(4);
  });

  it("does not go below 0 on decrement", () => {
    useNotificationStore.getState().decrementUnread(100);
    expect(useNotificationStore.getState().unreadCount).toBe(0);
  });

  it("pushes banners and deduplicates by id", () => {
    const s = useNotificationStore.getState();
    const n1 = makeNotification("n1");
    const n2 = makeNotification("n2");

    s.pushBanner(n1);
    s.pushBanner(n2);
    expect(useNotificationStore.getState().bannerQueue).toHaveLength(2);

    s.pushBanner(n1);
    expect(useNotificationStore.getState().bannerQueue).toHaveLength(2);
  });

  it("dismisses a banner by id", () => {
    const s = useNotificationStore.getState();
    s.pushBanner(makeNotification("n1"));
    s.dismissBanner("n1");
    expect(useNotificationStore.getState().bannerQueue).toHaveLength(0);
  });

  it("resets all state on reset()", () => {
    const s = useNotificationStore.getState();
    s.setUnreadCount(10);
    s.pushBanner(makeNotification());

    s.reset();
    expect(useNotificationStore.getState().unreadCount).toBe(0);
    expect(useNotificationStore.getState().bannerQueue).toHaveLength(0);
  });
});
