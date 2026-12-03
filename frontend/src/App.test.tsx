import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import App from "./App";

vi.mock("./services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./services/api")>();
  return {
    ...actual,
    getHealth: vi.fn().mockResolvedValue({
      status: "ok",
      engine: "MELBA",
      melba_version: "0.2.0",
    }),
  };
});

describe("Landing page team information", () => {
  it("shows all four developers with their roles", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>,
    );

    expect(container.querySelectorAll(".landing-team-card")).toHaveLength(4);
    expect(container.querySelectorAll(".landing-team-photo")).toHaveLength(4);
    expect(screen.getByText("Sifa Aurahman")).toBeInTheDocument();
    expect(screen.getByText("Abdul Muhis")).toBeInTheDocument();
    expect(screen.getByText("Muhammad Rif'an")).toBeInTheDocument();
    expect(screen.getByText("Abdul Muhyi")).toBeInTheDocument();
  });
});

describe("Economic calculator number fields", () => {
  it("provides a link back to the public landing page from the workspace", () => {
    render(
      <MemoryRouter initialEntries={["/app/economics"]}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Kembali ke laman utama" })).toHaveAttribute("href", "/");
  });

  it("replaces a zero value when typing a new number", () => {
    render(
      <MemoryRouter initialEntries={["/app/economics"]}>
        <App />
      </MemoryRouter>,
    );

    const field = screen.getByRole("spinbutton", { name: "Intersep permintaan · a" });
    fireEvent.change(field, { target: { value: "0" } });
    fireEvent.focus(field);
    expect(field).toHaveProperty("value", "");

    fireEvent.change(field, { target: { value: "0" } });
    expect(field).toHaveProperty("value", "0");
    fireEvent.blur(field);
    fireEvent.focus(field);
    expect(field).toHaveProperty("value", "");

    fireEvent.change(field, { target: { value: "4" } });
    expect(field).toHaveProperty("value", "4");
  });

  it("replaces zero with the first digit if the field is already focused", () => {
    render(
      <MemoryRouter initialEntries={["/app/economics"]}>
        <App />
      </MemoryRouter>,
    );

    const field = screen.getByRole("spinbutton", { name: "Intersep permintaan · a" });
    fireEvent.change(field, { target: { value: "0" } });
    fireEvent.keyDown(field, { key: "2" });
    expect(field).toHaveProperty("value", "2");
  });
});
