import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./ui";

describe("Button", () => {
  it("renders its action label and forwards clicks", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Train model</Button>);
    fireEvent.click(screen.getByRole("button", { name: "Train model" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("keeps unavailable actions disabled", () => {
    render(<Button disabled>Train model</Button>);
    expect(screen.getByRole("button", { name: "Train model" })).toBeDisabled();
  });
});
