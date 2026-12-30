import * as React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { access_token: "token" } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/dialog", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => (
    <>{children}</>
  );
  return {
    Dialog: Pass,
    DialogContent: Pass,
    DialogHeader: Pass,
    DialogTitle: Pass,
    DialogTrigger: Pass,
  };
});

import { toast } from "sonner";
import { NewPatientDialog } from "@/components/new-patient-dialog";

const fetchMock = vi.fn();
const groupSelect = () => screen.getAllByRole("combobox")[0];

async function fillAndSave() {
  await userEvent.type(screen.getByLabelText("First Name"), "Ada");
  await userEvent.type(screen.getByLabelText("MRN"), "MRN-7");
  await userEvent.click(groupSelect());
  await userEvent.click(screen.getByRole("option", { name: "DMC" }));
  await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
}

describe("NewPatientDialog", { timeout: 20_000 }, () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("creates the patient with the user's token and reloads the list", async () => {
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));
    const onPatientAdded = vi.fn();
    render(<NewPatientDialog onPatientAdded={onPatientAdded} />);

    await fillAndSave();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/patients$/);
    expect(init).toMatchObject({
      method: "POST",
      headers: {
        Authorization: "Bearer token",
        "Content-Type": "application/json",
      },
    });
    expect(JSON.parse(init.body)).toMatchObject({
      firstName: "Ada",
      mrn: "MRN-7",
      group: "DMC",
    });
    expect(toast.success).toHaveBeenCalledWith(
      "Patient created successfully!",
      expect.anything(),
    );
    expect(onPatientAdded).toHaveBeenCalledOnce();
  });

  it("explains a duplicate MRN instead of reporting a generic failure", async () => {
    fetchMock.mockResolvedValue(new Response("duplicate", { status: 409 }));
    const onPatientAdded = vi.fn();
    render(<NewPatientDialog onPatientAdded={onPatientAdded} />);

    await fillAndSave();

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("MRN already exists in this group"),
      expect.anything(),
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(onPatientAdded).not.toHaveBeenCalled();
  });

  // KNOWN BUG: on a 409 the dialog returns normally instead of throwing, so
  // PatientForm treats the save as done and resets DOB, Group, Insurance, PCP
  // and Clinic while the dialog stays open for the user to fix the MRN.
  // `it.fails` passes while the bug exists; drop `.fails` once it's fixed.
  it.fails(
    "keeps the user's choices after a duplicate MRN, so only the MRN needs fixing",
    async () => {
      fetchMock.mockResolvedValue(new Response("duplicate", { status: 409 }));
      render(<NewPatientDialog />);

      await fillAndSave();

      expect(groupSelect()).toHaveTextContent("DMC");
    },
  );
});
