import * as React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { access_token: "token" } }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// The menu item and dialog need Radix context that isn't under test here;
// render their children so the form mounts straight away.
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenuItem: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/dialog", () => {
  const Pass = ({ children }: { children?: React.ReactNode }) => <>{children}</>;
  return {
    Dialog: Pass,
    DialogContent: Pass,
    DialogHeader: Pass,
    DialogTitle: Pass,
    DialogTrigger: Pass,
  };
});

type FormProps = { onSubmit: (data: Record<string, unknown>) => Promise<void> };
const formProps = vi.hoisted(() => ({ current: null as null | FormProps }));
vi.mock("@/components/patient-form", () => ({
  PatientForm: (props: FormProps) => {
    formProps.current = props;
    return null;
  },
}));

import { toast } from "sonner";
import { EditPatientDialog, PATIENT_CHANGED_CODE } from "@/components/edit-patient-dialog";

const patient = {
  patientID: "7",
  firstName: "Ada",
  lastName: "Lovelace",
  dob: "1980-01-01T00:00:00",
  mrn: "MRN-7",
  group: "DMC",
  insurance: "Aetna",
  pcp: "",
  clinic: "",
  version: "2026-12-01T09:00:00.1234567",
};

const formData = { ...patient, lastName: "Byron", dob: "1980-01-01" };

const fetchMock = vi.fn();

async function submit() {
  await act(async () => {
    await formProps.current!.onSubmit(formData);
  });
}

describe("EditPatientDialog", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    formProps.current = null;
  });

  it("sends the version of the copy being edited", async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 204 });
    render(<EditPatientDialog patient={patient} />);

    await submit();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/api\/patients\/7$/);
    expect(JSON.parse(init.body)).toMatchObject({
      lastName: "Byron",
      version: patient.version,
    });
  });

  it("explains a conflicting edit and reloads the list", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ code: PATIENT_CHANGED_CODE, message: "changed" }),
    });
    const onPatientUpdated = vi.fn();
    render(<EditPatientDialog patient={patient} onPatientUpdated={onPatientUpdated} />);

    await submit();

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("Someone else updated this patient"),
      expect.anything(),
    );
    expect(onPatientUpdated).toHaveBeenCalledOnce();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("still reports a duplicate MRN, whose 409 body is plain text", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => {
        throw new SyntaxError("not JSON");
      },
    });
    const onPatientUpdated = vi.fn();
    render(<EditPatientDialog patient={patient} onPatientUpdated={onPatientUpdated} />);

    await submit();

    expect(toast.error).toHaveBeenCalledWith(
      expect.stringContaining("MRN already exists"),
      expect.anything(),
    );
    expect(onPatientUpdated).not.toHaveBeenCalled();
  });
});
