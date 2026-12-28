import { View, Text, ScrollView } from "react-native";
import { Link } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { Coffee, Newspaper, Tag, type AppIcon } from "@/components/icons";
import { LumiAnimation } from "@/components/LumiAnimation";
import { Appear } from "@/components/Motion";
import { TwoToneIcon } from "@/components/TwoToneIcon";
import { Button } from "@/components/ui/Button";
import { SocialSignIn } from "@/features/auth/components/SocialSignIn";

const VALUE_PROPS: { icon: AppIcon; title: string; body: string }[] = [
  {
    icon: Tag,
    title: "Pick your topics",
    body: "Choose from tech, climate, markets, culture, and more. We track only verified, reputable sources.",
  },
  {
    icon: Newspaper,
    title: "AI does the reading",
    body: "Lumi goes through thousands of articles a day and writes you a short briefing with its sources.",
  },
  {
    icon: Coffee,
    title: "Read in 5 minutes",
    body: "Your digest arrives at the time you choose. No ads.",
  },
];

export default function WelcomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background dark:bg-dark-background">
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-6 pt-10 pb-10"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Hero */}
        <View className="items-center mb-8">
          <LumiAnimation state="happy" size={144} />

          <View className="items-center gap-2 mt-2">
            <Text className="text-5xl font-display text-primary dark:text-dark-foreground text-center leading-tight">
              Lumi
            </Text>
            <Text className="text-lg text-muted-foreground dark:text-dark-muted-foreground text-center leading-relaxed max-w-xs">
              Stay informed,{"\n"}without the noise.
            </Text>
            <Text className="text-sm text-muted-foreground dark:text-dark-muted-foreground text-center max-w-xs mt-1">
              A short news digest on your topics, with sources. About 5 minutes to read.
            </Text>
          </View>
        </View>

        {/* Value proposition cards */}
        <View className="gap-3 mb-8">
          {VALUE_PROPS.map((step, i) => (
            <Appear
              key={step.title}
              index={i + 1}
              className="flex-row items-start gap-3 bg-card dark:bg-dark-card border border-border dark:border-dark-border rounded-2xl px-4 py-4"
            >
              <View className="w-10 h-10 rounded-xl bg-muted dark:bg-dark-muted items-center justify-center">
                <TwoToneIcon icon={step.icon} size={22} />
              </View>
              <View className="flex-1 pt-0.5">
                <Text className="text-foreground dark:text-dark-foreground font-semibold text-sm">
                  {step.title}
                </Text>
                <Text className="text-muted-foreground dark:text-dark-muted-foreground text-xs leading-relaxed mt-1">
                  {step.body}
                </Text>
              </View>
            </Appear>
          ))}
        </View>

        {/* Actions */}
        <View className="gap-3">
          <Link href="/(auth)/sign-up" asChild>
            <Button label="Create a free account" variant="primary" />
          </Link>

          <Link href="/(auth)/sign-in" asChild>
            <Button label="I already have an account" variant="secondary" />
          </Link>

          <SocialSignIn />

          <Text className="text-muted-foreground dark:text-dark-muted-foreground text-center text-xs mt-1">
            By continuing you agree to our{" "}
            <Text className="text-accent">Terms of Service</Text>
            {" "}and{" "}
            <Text className="text-accent">Privacy Policy</Text>.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
