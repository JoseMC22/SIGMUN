import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { useModalStack, isTopModal } from "./use-modal-topmost";

/**
 * Only ONE modal may accept a given Escape keydown, even when the top modal
 * unmounts (and pops itself from the stack) in the middle of the dispatch —
 * the real-browser ordering when the top modal closes from its own React
 * onKeyDown before the other modals' window listeners run.
 */
describe("use-modal-topmost — single-claim Escape", () => {
  type Ids = { parent?: symbol; child?: symbol };

  function Child({ ids }: { ids: Ids }) {
    ids.child = useModalStack(true);
    return <div data-testid="child" />;
  }

  function Harness({ withChild, ids }: { withChild: boolean; ids: Ids }) {
    ids.parent = useModalStack(true);
    return withChild ? <Child ids={ids} /> : null;
  }

  it("does not accept the same Escape event for a second modal after the top modal pops", async () => {
    const ids: Ids = {};
    const { rerender } = render(<Harness withChild={false} ids={ids} />);
    // Parent opens first; then the child modal opens on top of it.
    rerender(<Harness withChild ids={ids} />);
    expect(isTopModal(ids.parent!)).toBe(false);
    expect(isTopModal(ids.child!)).toBe(true);

    // A real Escape keydown starts: the top (child) modal claims it.
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(isTopModal(ids.child!)).toBe(true);

    // Worst-case ordering: the child closes and pops itself mid-dispatch.
    rerender(<Harness withChild={false} ids={ids} />);

    // The parent is now the stack top, but it must NOT also accept this same ESC.
    expect(isTopModal(ids.parent!)).toBe(false);

    // A new Escape keydown later does close the parent (previous behavior holds).
    await new Promise((r) => setTimeout(r, 0));
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(isTopModal(ids.parent!)).toBe(true);
  });
});
