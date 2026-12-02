import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouteError } from "@/components/route-error";

describe("RouteError", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("offers a retry and a way home", async () => {
    const retry = vi.fn();
    render(<RouteError error={new Error("boom")} retry={retry} />);

    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to home" })).toHaveAttribute("href", "/");

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("shows the server error digest as a reference", () => {
    const error = Object.assign(new Error("hidden in production"), { digest: "abc123" });
    render(<RouteError error={error} retry={() => {}} />);

    expect(screen.getByText("abc123")).toBeInTheDocument();
    expect(screen.queryByText("hidden in production")).not.toBeInTheDocument();
  });

  it("leaves the reference out when there is no digest", () => {
    render(<RouteError error="not even an Error" retry={() => {}} />);

    expect(screen.queryByText(/report it with this reference/)).not.toBeInTheDocument();
  });

  it("logs the error", () => {
    const error = new Error("boom");
    render(<RouteError error={error} retry={() => {}} />);

    expect(console.error).toHaveBeenCalledWith(error);
  });
});
