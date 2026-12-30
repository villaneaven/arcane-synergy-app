import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("@/components/patient-search-input", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/components/patient-search-input")>();
  return {
    ...actual,
    PatientSearchInput: ({
      value,
      onChange,
    }: {
      value: { fullName: string } | null;
      onChange: (p: unknown) => void;
    }) => (
      <div>
        <span data-testid="patient">{value?.fullName ?? "no patient"}</span>
        <button
          type="button"
          onClick={() =>
            onChange({
              patientID: 42,
              fullName: "Jane Doe",
              mrn: null,
              dob: null,
            })
          }
        >
          Pick Jane
        </button>
      </div>
    ),
  };
});

import { toast } from "sonner";
import { NewAdmissionDialog } from "@/components/new-admission-dialog";
import { EditAdmissionDialog } from "@/components/edit-admission-dialog";

const fetchMock = vi.fn();
const ok = () => new Response("{}", { status: 200 });
const failure = () => new Response("boom", { status: 500 });

const admissionDateBox = () => screen.getByLabelText(/^Admission Date/);
const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Save changes" }));

async function fillRequired() {
  await userEvent.click(screen.getByRole("button", { name: "Pick Jane" }));
  await userEvent.click(screen.getAllByRole("combobox")[2]);
  await userEvent.click(screen.getByRole("option", { name: "ER" }));
  fireEvent.change(admissionDateBox(), { target: { value: "03/02/2026" } });
  fireEvent.change(document.getElementById("date-notified")!, {
    target: { value: "03/02/2026" },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 2, 15, 9, 0));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("NewAdmissionDialog", { timeout: 20_000 }, () => {
  it("creates the admission with the user's token and reloads the list", async () => {
    fetchMock.mockResolvedValue(ok());
    const onAdmissionAdded = vi.fn();
    render(<NewAdmissionDialog onAdmissionAdded={onAdmissionAdded} />);

    await fillRequired();
    await save();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/admissions$/);
    expect(init).toMatchObject({
      method: "POST",
      headers: { Authorization: "Bearer token" },
    });
    expect(JSON.parse(init.body)).toMatchObject({
      patientID: "42",
      type: "ER",
    });
    expect(toast.success).toHaveBeenCalledWith(
      "Admission created successfully!",
      expect.anything(),
    );
    expect(onAdmissionAdded).toHaveBeenCalledOnce();
  });

  it("reports a failed save and doesn't reload the list", async () => {
    fetchMock.mockResolvedValue(failure());
    const onAdmissionAdded = vi.fn();
    render(<NewAdmissionDialog onAdmissionAdded={onAdmissionAdded} />);

    await fillRequired();
    await save();

    expect(toast.error).toHaveBeenCalledWith(
      "Error creating admission. Please try again.",
      expect.anything(),
    );
    expect(onAdmissionAdded).not.toHaveBeenCalled();
  });

  // KNOWN BUG: the dialog catches the error and returns normally, so
  // AdmissionForm treats the save as done and clears the patient and dates
  // while the dialog stays open for a retry. `it.fails` passes while the bug
  // exists; drop `.fails` once it's fixed.
  it.fails(
    "keeps what was entered after a failed save, so it can be retried",
    async () => {
      fetchMock.mockResolvedValue(failure());
      render(<NewAdmissionDialog />);

      await fillRequired();
      await save();

      expect(screen.getByTestId("patient")).toHaveTextContent("Jane Doe");
      expect(admissionDateBox()).toHaveValue("03/02/2026");
    },
  );
});

describe("EditAdmissionDialog", { timeout: 20_000 }, () => {
  const admission = {
    admissionId: "12",
    patientID: "42",
    patient: { patientID: 999, fullName: "Jane Doe", mrn: "MRN-1" },
    facilityType: "HOSPITAL",
    facility: undefined,
    type: "ADM",
    admissionDate: "2026-03-02T10:30:00",
    dateNotified: "2026-03-03T00:00:00",
    dischargeDate: undefined,
    dischargeTo: "Home",
    seenBy: undefined,
    notes: "Stable",
  };

  const renderDialog = (onAdmissionUpdated = vi.fn()) => {
    render(
      <EditAdmissionDialog
        admission={admission}
        onAdmissionUpdated={onAdmissionUpdated}
        trigger={<button type="button">Edit</button>}
      />,
    );
    return onAdmissionUpdated;
  };

  it("opens the form on the admission's current values", () => {
    renderDialog();

    expect(screen.getByTestId("patient")).toHaveTextContent("Jane Doe");
    expect(admissionDateBox()).toHaveValue("03/02/2026");
    expect(screen.getByLabelText("Discharge To")).toHaveValue("Home");
    expect(screen.getByLabelText("Notes")).toHaveValue("Stable");
  });

  it("saves to this admission, keeping its id and patient", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const onAdmissionUpdated = renderDialog();

    await userEvent.clear(screen.getByLabelText("Notes"));
    await userEvent.type(screen.getByLabelText("Notes"), "Discharged home");
    await save();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/admissions\/12$/);
    expect(init).toMatchObject({
      method: "PUT",
      headers: { Authorization: "Bearer token" },
    });
    expect(JSON.parse(init.body)).toMatchObject({
      admissionId: "12",
      patientID: "42",
      type: "ADM",
      notes: "Discharged home",
    });
    expect(toast.success).toHaveBeenCalledWith(
      "Admission updated successfully!",
      expect.anything(),
    );
    expect(onAdmissionUpdated).toHaveBeenCalledOnce();
  });

  it("reports a failed save and doesn't reload the list", async () => {
    fetchMock.mockResolvedValue(failure());
    const onAdmissionUpdated = renderDialog();

    await save();

    expect(toast.error).toHaveBeenCalledWith(
      "Failed to edit admission. Please try again.",
      expect.anything(),
    );
    expect(onAdmissionUpdated).not.toHaveBeenCalled();
  });
});
