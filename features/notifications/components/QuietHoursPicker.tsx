import { View, Text, Pressable, Platform } from "react-native";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { toTimeString, formatQuietHoursLabel } from "../utils/quietHours";

interface QuietHoursPickerProps {
  start: string | null;
  end: string | null;
  onChange: (start: string | null, end: string | null) => void;
}

type PickerMode = "start" | "end" | null;

export function QuietHoursPicker({ start, end, onChange }: QuietHoursPickerProps) {
  const [activePicker, setActivePicker] = useState<PickerMode>(null);
  const enabled = Boolean(start && end);

  function timeStringToDate(timeStr: string): Date {
    const [h, m] = timeStr.split(":").map(Number);
    const d = new Date();
    d.setHours(h, m, 0, 0);
    return d;
  }

  function handleToggle() {
    if (enabled) {
      onChange(null, null);
    } else {
      onChange("22:00", "07:00");
    }
  }

  function handleChange(event: DateTimePickerEvent, date?: Date) {
    if (event.type === "dismissed") {
      setActivePicker(null);
      return;
    }
    if (!date) return;
    const timeStr = toTimeString(date);

    if (activePicker === "start") {
      onChange(timeStr, end);
    } else if (activePicker === "end") {
      onChange(start, timeStr);
    }

    if (Platform.OS === "android") {
      setActivePicker(null);
    }
  }

  return (
    <View>
      <View className="flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-sm font-medium text-primary dark:text-teal-lighter">Quiet Hours</Text>
          <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mt-0.5">
            {enabled
              ? formatQuietHoursLabel(start, end)
              : "No quiet hours set"}
          </Text>
        </View>
        <Pressable
          onPress={handleToggle}
          className={`w-12 h-7 rounded-full ${enabled ? "bg-primary" : "bg-muted dark:bg-dark-muted"} justify-center`}
        >
          <View
            className={`w-5 h-5 rounded-full bg-background dark:bg-dark-background mx-1 ${enabled ? "ml-6" : "ml-1"}`}
          />
        </Pressable>
      </View>

      {enabled && (
        <View className="flex-row gap-3 mt-3">
          <Pressable
            onPress={() => setActivePicker("start")}
            className="flex-1 bg-muted dark:bg-dark-muted rounded-xl p-3 active:opacity-70"
          >
            <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mb-0.5">Starts</Text>
            <Text className="text-sm font-semibold text-primary dark:text-teal-lighter">
              {formatQuietHoursLabel(start, start).split(" –")[0]}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setActivePicker("end")}
            className="flex-1 bg-muted dark:bg-dark-muted rounded-xl p-3 active:opacity-70"
          >
            <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mb-0.5">Ends</Text>
            <Text className="text-sm font-semibold text-primary dark:text-teal-lighter">
              {end ? formatQuietHoursLabel(end, end).split(" –")[0] : "—"}
            </Text>
          </Pressable>
        </View>
      )}

      {activePicker !== null && (
        <DateTimePicker
          value={
            activePicker === "start" && start
              ? timeStringToDate(start)
              : activePicker === "end" && end
              ? timeStringToDate(end)
              : new Date()
          }
          mode="time"
          is24Hour={false}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={handleChange}
        />
      )}
    </View>
  );
}
