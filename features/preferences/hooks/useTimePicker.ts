import { useState } from "react";
import { Platform } from "react-native";
import type { DateTimePickerEvent } from "@react-native-community/datetimepicker";

/**
 * Preset delivery-time chips shown alongside the custom picker, in settings
 * and onboarding.
 */
export const PRESET_TIMES = ["06:00", "07:00", "08:00", "09:00", "12:00", "18:00", "20:00"];

export function timeStringToDate(time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

export function dateToTimeString(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

interface UseTimePickerOptions {
  initialTime: string;
  /** Called whenever a time selection should take effect. */
  onCommit: (time: string) => void;
  /**
   * When true (default), iOS spinner scrubbing only updates the buffered
   * `pendingTime` until `saveCustomTime()` is called explicitly — mirrors the
   * settings hub's "Save 08:00" confirm step. Set false for flows (like
   * onboarding) that commit immediately and rely on their own outer
   * "Continue" step instead of a picker-local Save button.
   */
  deferIosCommit?: boolean;
}

/**
 * Encapsulates the preset/custom delivery-time picker state machine — five
 * interacting pieces of state with platform-forked commit semantics that were
 * previously duplicated between the settings hub and the onboarding schedule
 * screen (docs/ENGINEERING_AUDIT.md §2/§8).
 */
export function useTimePicker({ initialTime, onCommit, deferIosCommit = true }: UseTimePickerOptions) {
  const [deliveryTime, setDeliveryTime] = useState(initialTime);
  const [pickerDate, setPickerDate] = useState<Date>(timeStringToDate(initialTime));
  const [pendingTime, setPendingTime] = useState(initialTime);
  const [showCustom, setShowCustom] = useState(!PRESET_TIMES.includes(initialTime));
  const [showAndroidPicker, setShowAndroidPicker] = useState(false);

  const commit = (time: string) => {
    setDeliveryTime(time);
    onCommit(time);
  };

  const selectPresetTime = (t: string) => {
    setPickerDate(timeStringToDate(t));
    setPendingTime(t);
    setShowCustom(false);
    setShowAndroidPicker(false);
    commit(t);
  };

  const selectCustom = () => {
    setPendingTime(deliveryTime);
    setShowCustom(true);
    if (Platform.OS === "android") setShowAndroidPicker(true);
  };

  const handlePickerChange = (_: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowAndroidPicker(false);
      if (date) {
        const t = dateToTimeString(date);
        setPickerDate(date);
        setPendingTime(t);
        commit(t);
        setShowCustom(false);
      }
      return;
    }
    if (!date) return;
    setPickerDate(date);
    const t = dateToTimeString(date);
    setPendingTime(t);
    if (!deferIosCommit) commit(t);
  };

  const saveCustomTime = () => {
    commit(pendingTime);
    setShowCustom(false);
  };

  return {
    deliveryTime,
    pickerDate,
    pendingTime,
    showCustom,
    showAndroidPicker,
    selectPresetTime,
    selectCustom,
    handlePickerChange,
    saveCustomTime,
    setShowCustom,
  };
}
