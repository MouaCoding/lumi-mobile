import { useEffect } from "react";
import { AccessibilityInfo, Modal, Platform, ScrollView, Text, View } from "react-native";
import Animated, { FadeInDown, FadeInUp, FadeOutUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Button } from "@/components/ui/Button";
import { LumiAlert } from "@/components/ui/LumiAlert";
import { MOTION, SHADOWS } from "@/constants/theme";
import { closeDialog, dismissToast, useDialogStore } from "@/lib/dialog";

const TOAST_IN = FadeInUp.duration(MOTION.state);
// Leaves faster than it came.
const TOAST_OUT = FadeOutUp.duration(150);
const CARD_IN = FadeInDown.duration(MOTION.state);

const GOOD_NEWS_MS = 5_000;
// Below the header, so a message that stays doesn't cover the way back.
const HEADER_HEIGHT = 60;

/** Draws whatever `showAlert` asks for. Mounted once, above the screens. */
export function LumiDialogHost() {
  const { dialog, toast } = useDialogStore();
  return (
    <>
      {toast && <ToastMessage key={toast.id} {...toast} />}
      {dialog && <Dialog key={dialog.id} {...dialog} />}
    </>
  );
}

type ToastProps = NonNullable<ReturnType<typeof useDialogStore.getState>["toast"]>;
type DialogProps = NonNullable<ReturnType<typeof useDialogStore.getState>["dialog"]>;

function ToastMessage({ id, tone, title, message }: ToastProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    // iOS has no live regions. Android and the web read the alert out themselves.
    if (Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(message ? `${title}. ${message}` : title);
    }
    if (tone === "warning" || tone === "danger") return;
    const timer = setTimeout(() => dismissToast(id), GOOD_NEWS_MS);
    return () => clearTimeout(timer);
  }, [id, tone, title, message]);

  return (
    <Animated.View
      entering={TOAST_IN}
      exiting={TOAST_OUT}
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: insets.top + HEADER_HEIGHT + 8,
        paddingHorizontal: 12,
        alignItems: "center",
        zIndex: 1100,
      }}
    >
      <View style={[{ width: "100%", maxWidth: 480, borderRadius: 16 }, SHADOWS.elevated]}>
        <LumiAlert tone={tone} title={title} message={message} onDismiss={() => dismissToast(id)} />
      </View>
    </Animated.View>
  );
}

function Dialog({ tone, title, message, buttons }: DialogProps) {
  return (
    // Modal keeps focus inside, and reports Escape and the back button.
    <Modal visible transparent animationType="fade" onRequestClose={() => closeDialog()}>
      <View className="flex-1 bg-black/50 items-center justify-center px-6 py-12">
        <Animated.View entering={CARD_IN} style={{ width: "100%", maxWidth: 384, maxHeight: "100%" }}>
          <View
            accessibilityViewIsModal
            className="bg-background dark:bg-dark-card rounded-3xl max-h-full"
            style={SHADOWS.modal}
          >
            {/* Scrolls only when large system text makes it taller than the screen. */}
            <ScrollView className="grow-0" contentContainerClassName="px-6 pt-4 pb-6" bounces={false}>
              <View className="items-center">
                <LumiAnimation state={tone} size={120} />
                <Text
                  accessibilityRole="header"
                  className="text-xl font-display text-foreground dark:text-dark-foreground text-center mt-2"
                >
                  {title}
                </Text>
                {message && (
                  <Text className="text-foreground dark:text-dark-foreground text-sm text-center leading-relaxed mt-2">
                    {message}
                  </Text>
                )}
              </View>
              <View className="gap-3 mt-6">
                {buttons.map((button) => (
                  <Button
                    key={button.text}
                    label={button.text}
                    variant={
                      button.style === "destructive"
                        ? "danger"
                        : button.style === "cancel"
                          ? "secondary"
                          : "primary"
                    }
                    onPress={() => closeDialog(button)}
                  />
                ))}
              </View>
            </ScrollView>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
