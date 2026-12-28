import { Link, Stack } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not Found" }} />
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-1 items-center justify-center">
          <Link href="/(tabs)" asChild>
            <EmptyState
              lumi="warning"
              title="Page not found"
              subtitle="This page doesn't exist."
              actionLabel="Go to my digest"
              onAction={() => {}}
            />
          </Link>
        </View>
      </SafeAreaView>
    </>
  );
}
