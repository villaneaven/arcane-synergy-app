import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { access_token: "token" } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from "sonner";
import { BulkDeleteButton } from "@/components/data-table/bulk-delete-button";

const fetchMock = vi.fn();

function setup(selectedIds: string[]) {
  const onDeleted = vi.fn();
  render(
    <BulkDeleteButton
      selectedIds={selectedIds}
      resource="patients"
      noun="patient"
      description="This will permanently delete the selected patient(s)."
      onDeleted={onDeleted}
    />,
  );
  return { onDeleted };
}

async function confirmDelete() {
  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(dialog).toHaveTextContent("Delete patient(s)?");
  await userEvent.click(
    screen.getAllByRole("button", { name: "Delete" }).find((b) => dialog.contains(b))!,
  );
}

describe("BulkDeleteButton", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  it("is disabled until rows are selected", () => {
    setup([]);

    expect(screen.getByRole("button", { name: "Delete" })).toBeDisabled();
  });

  it("deletes every selected row after confirmation", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const { onDeleted } = setup(["1", "2"]);

    await confirmDelete();

    expect(fetchMock.mock.calls.map(([url, init]) => [url, init.method])).toEqual([
      [expect.stringMatching(/\/api\/patients\/1$/), "DELETE"],
      [expect.stringMatching(/\/api\/patients\/2$/), "DELETE"],
    ]);
    expect(onDeleted).toHaveBeenCalledOnce();
    expect(toast.success).toHaveBeenCalledWith(
      "Selected patient(s) deleted successfully.",
      expect.anything(),
    );
  });

  it("stops at the first failure and keeps the selection", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValue(new Response(null, { status: 204 }));
    const { onDeleted } = setup(["1", "2"]);

    await confirmDelete();

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(onDeleted).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(
      "Failed to delete selected patient(s). Try again later.",
      expect.anything(),
    );
  });
});
