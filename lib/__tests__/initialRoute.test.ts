/**
 * Where the app opens when the OS gives it no path, as Expo Go does. The router
 * then falls back to the first screen of the first group, so the sign-in group
 * has to say which of its screens comes first.
 */
import { getRoutes } from "expo-router/build/getRoutes";
import { createSeededRootState } from "expo-router/build/global-state/createSeededNavigationState";
import { withLoadedLayouts } from "expo-router/build/layoutAnchor";
import * as AuthLayout from "../../app/(auth)/_layout";

jest.mock("expo-router", () => ({ Stack: () => null }));

const AUTH_LAYOUT = "./(auth)/_layout.tsx";
const files = [
  "./_layout.tsx",
  AUTH_LAYOUT,
  "./(auth)/sign-in.tsx",
  "./(auth)/sign-up.tsx",
  "./(auth)/welcome.tsx",
  "./(tabs)/_layout.tsx",
  "./(tabs)/index.tsx",
];

/** Stands in for the app folder. Only the layout under test is the real module. */
const routes = Object.assign(
  (file: string) => (file === AUTH_LAYOUT ? AuthLayout : { default: (): null => null }),
  { keys: () => files, resolve: (file: string) => file, id: "app" },
);

interface State {
  index?: number;
  routes: { name: string; state?: State }[];
}

function openScreen(state: State): string[] {
  const route = state.routes[state.index ?? state.routes.length - 1];
  return [route.name, ...(route.state ? openScreen(route.state) : [])];
}

it("opens on the welcome screen when there is no start path", () => {
  const root = getRoutes(routes as never)!;
  const state = withLoadedLayouts(() => createSeededRootState(undefined, root));
  expect(openScreen(state as State).slice(-2)).toEqual(["(auth)", "welcome"]);
});
