import { View, Text, Pressable } from "react-native";
import { showAlert } from "@/lib/dialog";
import * as WebBrowser from "expo-web-browser";
import * as Haptics from "expo-haptics";
import { ArrowSquareOut, Cookie } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { useThemeColors } from "@/hooks/useThemeColors";

interface MorselFooterProps {
  funFact: string | null | undefined;
  sourceUrl?: string | null;
}

/**
 * "Today's morsel" — a short, source-grounded fun fact that closes a Bites
 * digest (RFC-013). Renders nothing when no fact is available (never fabricated
 * server-side). Tapping the source opens the citation in an in-app browser.
 */
export function MorselFooter({ funFact, sourceUrl }: MorselFooterProps) {
  const { iconAccent } = useThemeColors();
  if (!funFact) return null;

  const openSource = async () => {
    if (!sourceUrl) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      await WebBrowser.openBrowserAsync(sourceUrl);
    } catch {
      showAlert("danger", "Couldn't open that link", "Check your connection and try again.");
    }
  };

  return (
    <View className="mx-5 mb-8 mt-1 bg-primary/5 dark:bg-primary/15 border border-primary/20 dark:border-primary/30 rounded-2xl p-4 flex-row items-center gap-2">
      <View className="flex-1">
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Cookie size={14} weight="fill" color={iconAccent} />
          <Text className="text-primary dark:text-teal-lighter text-[11px] font-semibold uppercase tracking-wider">
            Today&apos;s morsel
          </Text>
      </View>
      <Text className="text-foreground dark:text-dark-foreground text-sm leading-relaxed">
        {funFact}
      </Text>
      {sourceUrl ? (
        <Pressable
          onPress={openSource}
          className="flex-row items-center gap-1 mt-2 self-start active:opacity-70"
        >
          <Text className="text-accent text-xs font-medium">Source</Text>
          <ArrowSquareOut size={13} weight="bold" color={iconAccent} />
        </Pressable>
      ) : null}
      </View>
      <LumiAnimation state="idea" size={88} />
    </View>
  );
}
