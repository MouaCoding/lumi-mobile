import { ComponentType } from "react";
import { View, Text } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Rss, Sparkles, Sun } from "lucide-react-native";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Button } from "@/components/ui/Button";
import { useThemeColors } from "@/hooks/useThemeColors";

type IconComponent = ComponentType<{ size?: number; color?: string }>;

const HOW_IT_WORKS: { icon: IconComponent; title: string; body: string }[] = [
  { icon: Rss,      title: "We listen",     body: "Lumi ingests hundreds of verified sources across your chosen topics." },
  { icon: Sparkles, title: "We synthesise", body: "AI distils the signal from the noise into a clear, cited briefing." },
  { icon: Sun,      title: "You read",      body: "A calm 5-minute digest lands at the time you choose, every day." },
];

export default function WelcomeScreen() {
  const { iconPrimary } = useThemeColors();
  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <View className="flex-1 px-6 justify-between pb-10">

        {/* Hero */}
        <View className="flex-1 items-center justify-center gap-6">
          <LumiAnimation state="glow" size={96} />

          <View className="items-center gap-2">
            <Text className="text-5xl font-display text-primary dark:text-dark-foreground text-center leading-tight">
              Lumi
            </Text>
            <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-base leading-relaxed max-w-xs">
              Your daily briefing, distilled.{"\n"}Stay informed in under 5 minutes.
            </Text>
          </View>

          {/* How it works strip */}
          <View className="w-full gap-3 mt-2">
            {HOW_IT_WORKS.map((step) => (
              <View key={step.title} className="flex-row items-start gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-3">
                <View className="mt-0.5">
                  <step.icon size={20} color={iconPrimary} />
                </View>
                <View className="flex-1">
                  <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">{step.title}</Text>
                  <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs leading-relaxed mt-0.5">{step.body}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Actions */}
        <View className="gap-3">
          <Link href="/(auth)/sign-up" asChild>
            <Button label="Get started" variant="primary" />
          </Link>

          <Link href="/(auth)/sign-in" asChild>
            <Button label="Sign in" variant="secondary" />
          </Link>

          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-xs mt-1">
            By continuing you agree to our{" "}
            <Text className="text-accent">Terms of Service</Text> and{" "}
            <Text className="text-accent">Privacy Policy</Text>.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
