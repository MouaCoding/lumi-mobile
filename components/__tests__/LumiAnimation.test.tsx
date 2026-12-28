import { AccessibilityInfo } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { LumiAnimation } from "../LumiAnimation";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
jest.mock("expo-image", () => ({ Image: "ExpoImage" }));

async function picture(reduceMotion: boolean): Promise<string> {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(reduceMotion);
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(<LumiAnimation state="danger" />);
  });
  return JSON.stringify(
    renderer.root.find((n) => (n.type as unknown) === "ExpoImage").props.source,
  );
}

afterEach(() => jest.restoreAllMocks());

it("plays the animation by default", async () => {
  expect(await picture(false)).toContain("danger.webp");
});

it("shows a still picture to people who turned on reduced motion", async () => {
  expect(await picture(true)).toContain("danger-still.webp");
});
