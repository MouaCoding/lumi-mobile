import { Link, Stack } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Map } from "lucide-react-native";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: "Not Found" }} />
      <SafeAreaView className="flex-1 bg-background">
        <View className="flex-1 items-center justify-center">
          <Link href="/(tabs)" asChild>
            <EmptyState
              icon={Map}
              title="Page not found"
              subtitle="This page doesn't exist. Tap here to go back to your digest."
              actionLabel="Go to Digest"
              onAction={() => {}}
            />
          </Link>
        </View>
      </SafeAreaView>
    </>
  );
}
