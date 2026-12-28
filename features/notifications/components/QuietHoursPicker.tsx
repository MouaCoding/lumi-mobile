import { View, Text, Pressable, Platform, Switch } from "react-native";
import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useState } from "react";
import { useThemeColors } from "@/hooks/useThemeColors";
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
  const { switchTrackTrue, switchTrackFalse, switchThumb } = useThemeColors();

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
          <Text className="text-sm font-medium text-primary dark:text-dark-foreground">Quiet Hours</Text>
          <Text className="text-xs text-muted-foreground dark:text-dark-muted-foreground mt-0.5">
            {enabled
              ? formatQuietHoursLabel(start, end)
              : "No quiet hours set"}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Quiet Hours"
          value={enabled}
          onValueChange={handleToggle}
          trackColor={{ false: switchTrackFalse, true: switchTrackTrue }}
          thumbColor={switchThumb}
        />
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
