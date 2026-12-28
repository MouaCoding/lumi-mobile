import React, { useState } from "react";
import {
  View,
  Text,
  SectionList,
  Pressable,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { ArrowLeft } from "@/components/icons";
import { Appear } from "@/components/Motion";
import {
  useNotifications,
  useMarkRead,
  useMarkAllRead,
} from "../hooks/useNotifications";
import { useNotificationNavigation } from "../hooks/useNotificationNavigation";
import { NotificationCard } from "../components/NotificationCard";
import { DigestNotificationCard } from "../components/DigestNotificationCard";
import { useNotificationStore } from "../stores/notificationStore";
import { groupNotifications } from "../utils/grouping";
import type { AppNotification } from "../types";
import { COLORS } from "@/constants/theme";
import { useThemeColors } from "@/hooks/useThemeColors";
import { EmptyState } from "@/components/ui/EmptyState";
import { PageLoadingSpinner } from "@/components/PageLoadingSpinner";
import { Skeleton } from "@/components/ui/Skeleton";

export function NotificationCenter() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotificationStore();
  const { notifications, isLoading, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } =
    useNotifications();
  const { mutate: markRead } = useMarkRead();
  const { mutate: markAllRead, isPending: isMarkingAll } = useMarkAllRead();
  const { navigate } = useNotificationNavigation();

  const [isRefreshing, setIsRefreshing] = useState(false);

  async function handleRefresh() {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  }

  function handleNotificationPress(notification: AppNotification) {
    if (!notification.read) markRead(notification.id);
    navigate(notification, "notification_center");
  }

  const groups = groupNotifications(notifications);

  if (isLoading) {
    return (
      <View className="flex-1 bg-background dark:bg-dark-background" style={{ paddingTop: insets.top }}>
        <Header unreadCount={0} onMarkAll={() => {}} isMarkingAll={false} onClose={() => router.back()} />
        <View className="gap-3 px-4 py-4">
          {[1, 2, 3].map((i) => (
            <View key={i} className="flex-row items-start gap-3 px-4 py-4 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl">
              <Skeleton width={36} height={36} rounded="full" />
              <View className="flex-1 gap-2">
                <Skeleton height={14} width="75%" rounded="md" />
                <Skeleton height={12} rounded="md" />
                <Skeleton height={12} width="40%" rounded="md" />
              </View>
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (notifications.length === 0) {
    return (
      <View className="flex-1 bg-background dark:bg-dark-background" style={{ paddingTop: insets.top }}>
        <Header
          unreadCount={unreadCount}
          onMarkAll={() => markAllRead()}
          isMarkingAll={isMarkingAll}
          onClose={() => router.back()}
        />
        <EmptyState
          title="All caught up"
          subtitle="No notifications yet. Lumi will tell you when your digest is ready."
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-background dark:bg-dark-background" style={{ paddingTop: insets.top }}>
      <Header
        unreadCount={unreadCount}
        onMarkAll={() => markAllRead()}
        isMarkingAll={isMarkingAll}
        onClose={() => router.back()}
      />

      <SectionList
        sections={groups}
        keyExtractor={(item) => item.id}
        renderSectionHeader={({ section: { label } }) => (
          <View className="px-4 py-2 bg-background dark:bg-dark-background">
            <Text className="text-xs font-semibold text-muted-foreground dark:text-dark-muted-foreground uppercase tracking-wider">
              {label}
            </Text>
          </View>
        )}
        renderItem={({ item, index }) => {
          const isDigest = item.type === "daily_digest_ready" || item.type === "weekly_digest_ready";
          return (
            <Appear index={index} once={`notification-${item.id}`}>
              {isDigest ? (
                <DigestNotificationCard notification={item} onPress={handleNotificationPress} />
              ) : (
                <NotificationCard notification={item} onPress={handleNotificationPress} onMarkRead={markRead} />
              )}
            </Appear>
          );
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
          />
        }
        onEndReached={() => { if (hasNextPage && !isFetchingNextPage) fetchNextPage(); }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={
          isFetchingNextPage ? (
            <PageLoadingSpinner />
          ) : undefined
        }
        ItemSeparatorComponent={() => <View className="h-px bg-border dark:bg-dark-border mx-4" />}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
      />
    </View>
  );
}

interface HeaderProps {
  unreadCount: number;
  onMarkAll: () => void;
  isMarkingAll: boolean;
  onClose: () => void;
}

function Header({ unreadCount, onMarkAll, isMarkingAll, onClose }: HeaderProps) {
  const { iconPrimary } = useThemeColors();
  return (
    <View className="flex-row items-center px-4 py-3 border-b border-border dark:border-dark-border">
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Back"
        className="w-11 h-11 items-center justify-center active:opacity-70"
      >
        <ArrowLeft size={22} color={iconPrimary} />
      </Pressable>

      <Text className="flex-1 text-center text-lg font-semibold text-primary dark:text-dark-foreground">
        Notifications
      </Text>

      {unreadCount > 0 ? (
        <Pressable onPress={onMarkAll} disabled={isMarkingAll} className="active:opacity-70">
          <Text className="text-sm text-accent font-medium">
            {isMarkingAll ? "Clearing…" : "Mark all read"}
          </Text>
        </Pressable>
      ) : (
        <View className="w-[85px]" />
      )}
    </View>
  );
}
