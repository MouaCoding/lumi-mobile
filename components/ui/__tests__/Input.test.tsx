import { Children } from "react";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Input } from "../Input";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(element: React.ReactElement): Promise<ReactTestRenderer> {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(element);
  });
  return renderer;
}

/** Strings sitting directly inside a <View>, which React Native doesn't allow. */
const strayText = (renderer: ReactTestRenderer) =>
  renderer.root
    .findAll((node) => (node.type as unknown) === "View")
    .flatMap((view) => Children.toArray(view.props.children))
    .filter((child) => typeof child === "string");

describe("Input", () => {
  // Screens keep "no error" as an empty string, and `"" && <Text />` renders "".
  it("puts no stray text in the layout when the error is an empty string", async () => {
    const renderer = await render(<Input label="Email" error="" />);
    expect(strayText(renderer)).toEqual([]);
  });

  it("shows the error message when there is one", async () => {
    const renderer = await render(<Input label="Email" error="Enter a valid email address." />);
    expect(JSON.stringify(renderer.toJSON())).toContain("Enter a valid email address.");
  });
});
