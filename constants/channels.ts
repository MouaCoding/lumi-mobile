import type { ComponentType } from "react";
import { Bell, Mail, Smartphone } from "lucide-react-native";
import type { Database } from "@/types/supabase";

/**
 * Canonical delivery-channel definitions. Single source of truth for the
 * UI channel id ↔ DB enum mapping and the display metadata shown in
 * settings/onboarding — previously duplicated (and drifted on copy) across
 * app/(tabs)/settings.tsx and the onboarding/settings schedule screens.
 */

export type UIChannel = "push" | "email" | "app";
export type DBChannel = Database["public"]["Enums"]["delivery_channel"];

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export interface ChannelMeta {
  id: UIChannel;
  icon: IconComponent;
  label: string;
  description: string;
}

export const CHANNELS: ChannelMeta[] = [
  { id: "push", icon: Bell, label: "Push notifications", description: "Alerts on your device" },
  { id: "email", icon: Mail, label: "Email digest", description: "Daily email summary" },
  { id: "app", icon: Smartphone, label: "In-app", description: "Badge and notification inbox" },
];

export const UI_TO_DB_CHANNEL: Record<UIChannel, DBChannel> = {
  push: "push",
  email: "email",
  app: "in_app",
};

export const DB_TO_UI_CHANNEL: Record<DBChannel, UIChannel> = {
  push: "push",
  email: "email",
  in_app: "app",
};

/** UI channel ids (from the store/local state) → DB enum values for persistence. */
export function toDbChannels(channels: string[]): DBChannel[] {
  const mapped = (channels.length ? channels : ["push"]).map(
    (c) => UI_TO_DB_CHANNEL[c as UIChannel] ?? (c as DBChannel),
  );
  return Array.from(new Set(mapped));
}

/** DB enum values (read back from user_preferences) → UI channel ids. */
export function toUiChannels(channels: string[]): UIChannel[] {
  return channels.map((c) => DB_TO_UI_CHANNEL[c as DBChannel] ?? (c as UIChannel));
}
