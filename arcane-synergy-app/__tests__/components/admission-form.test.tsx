import * as React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PatientOption } from "@/components/patient-search-input";

const jane: PatientOption = {
  patientID: 42,
  fullName: "Jane Doe",
  mrn: "MRN-1",
  dob: "1980-01-01T00:00:00",
};
vi.mock("@/components/patient-search-input", () => ({
  PatientSearchInput: ({
    value,
    onChange,
  }: {
    value: PatientOption | null;
    onChange: (p: PatientOption | null) => void;
  }) => (
    <div>
      <span data-testid="patient">{value?.fullName ?? "no patient"}</span>
      <button type="button" onClick={() => onChange(jane)}>
        Pick Jane
      </button>
    </div>
  ),
}));

import { AdmissionForm } from "@/components/admission-form";
import { DX_OPTIONS, FACILITY_OPTIONS } from "@/lib/admission-options";
import {
  ADMISSION_DATE_IN_FUTURE,
  DATE_NOTIFIED_IN_FUTURE,
  DATE_SEEN_BEFORE_DISCHARGE,
  DISCHARGE_BEFORE_ADMISSION,
  INVALID_DATE,
} from "@/lib/admission-validation";

type FormProps = React.ComponentProps<typeof AdmissionForm>;
type OnSubmit = FormProps["onSubmit"];

function renderForm(props: Partial<FormProps> = {}) {
  const onSubmit = props.onSubmit ?? vi.fn<OnSubmit>(async () => {});
  const onCancel = vi.fn();
  const view = render(
    <AdmissionForm onCancel={onCancel} {...props} onSubmit={onSubmit} />,
  );
  return { onSubmit: vi.mocked(onSubmit), onCancel, container: view.container };
}

const selects = () => {
  const [facilityType, facility, type, dx, notificationSource] =
    screen.getAllByRole("combobox");
  return { facilityType, facility, type, dx, notificationSource };
};

async function choose(trigger: HTMLElement, option: string) {
  await userEvent.click(trigger);
  await userEvent.click(screen.getByRole("option", { name: option }));
}

const admissionDateBox = () => screen.getByLabelText(/^Admission Date/);
const admissionTimeBox = () => screen.getByLabelText("Time");
const dateNotifiedBox = () =>
  document.getElementById("date-notified") as HTMLInputElement;
const dischargeDateBox = () => screen.getByLabelText("Discharge Date");
const dateSeenBox = () => screen.getByLabelText("Date Seen");

const type = (box: HTMLElement, text: string) =>
  fireEvent.change(box, { target: { value: text } });
const saveButton = () => screen.getByRole("button", { name: "Save changes" });
const save = () => userEvent.click(saveButton());

async function fillRequired() {
  await userEvent.click(screen.getByRole("button", { name: "Pick Jane" }));
  await choose(selects().type, "ADM");
  type(admissionDateBox(), "03/02/2026");
  type(dateNotifiedBox(), "03/02/2026");
}

describe("AdmissionForm", { timeout: 20_000 }, () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 2, 15, 9, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("submits everything that was entered", async () => {
    const { onSubmit } = renderForm();

    await fillRequired();
    fireEvent.change(admissionTimeBox(), { target: { value: "10:30" } });
    await choose(selects().facilityType, "HOSPITAL");
    await choose(selects().facility, FACILITY_OPTIONS.HOSPITAL[0]);
    await choose(selects().dx, DX_OPTIONS[0]);
    await choose(selects().notificationSource, "FAX");
    type(dischargeDateBox(), "03/05/2026");
    type(screen.getByLabelText("Discharge To"), "Home");
    type(dateSeenBox(), "03/06/2026");
    type(screen.getByLabelText("Seen by"), "Dr. Ochoa");
    type(screen.getByLabelText("Notes"), "Follow up in a week");
    await save();

    expect(onSubmit).toHaveBeenCalledWith({
      patientID: "42",
      facilityType: "HOSPITAL",
      facility: FACILITY_OPTIONS.HOSPITAL[0],
      type: "ADM",
      admissionDate: new Date(2026, 2, 2, 10, 30).toISOString(),
      dx: DX_OPTIONS[0],
      notificationSource: "FAX",
      dateNotified: new Date(2026, 2, 2).toISOString(),
      dischargeDate: new Date(2026, 2, 5).toISOString(),
      dischargeTo: "Home",
      dateSeen: new Date(2026, 2, 6).toISOString(),
      seenBy: "Dr. Ochoa",
      notes: "Follow up in a week",
    });
  });

  it("leaves the optional dates out when they're blank", async () => {
    const { onSubmit } = renderForm();

    await fillRequired();
    await save();

    expect(onSubmit.mock.lastCall![0]).toMatchObject({
      dischargeDate: undefined,
      dateSeen: undefined,
      facilityType: "",
      facility: "",
      dischargeTo: "",
    });
  });

  it("only offers a facility once a facility type is chosen, and clears it on a type change", async () => {
    const { onSubmit } = renderForm();

    expect(selects().facility).toBeDisabled();
    await choose(selects().facilityType, "HOSPITAL");
    await choose(selects().facility, FACILITY_OPTIONS.HOSPITAL[0]);
    await choose(selects().facilityType, "SNF");

    await fillRequired();
    await save();
    expect(onSubmit.mock.lastCall![0]).toMatchObject({
      facilityType: "SNF",
      facility: "",
    });
  });

  describe("date checks", () => {
    it.each([
      [
        "an Admission Date after today",
        admissionDateBox,
        "03/16/2026",
        ADMISSION_DATE_IN_FUTURE,
      ],
      [
        "a Date Notified after today",
        dateNotifiedBox,
        "03/16/2026",
        DATE_NOTIFIED_IN_FUTURE,
      ],
      [
        "an impossible Admission Date",
        admissionDateBox,
        "02/30/2026",
        INVALID_DATE,
      ],
    ])("rejects %s", async (_case, box, text, message) => {
      const { onSubmit } = renderForm();
      await fillRequired();

      type(box(), text);

      expect(screen.getByText(message)).toBeInTheDocument();
      expect(box()).toHaveAttribute("aria-invalid", "true");
      expect(saveButton()).toBeDisabled();
      fireEvent.submit(saveButton().closest("form")!);
      expect(onSubmit).not.toHaveBeenCalled();
    });

    it("accepts today's date", async () => {
      const { onSubmit } = renderForm();
      await fillRequired();

      type(admissionDateBox(), "03/15/2026");
      await save();

      expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("rejects a Discharge Date before the Admission Date", async () => {
      renderForm();
      await fillRequired();

      type(dischargeDateBox(), "03/01/2026");

      expect(screen.getByText(DISCHARGE_BEFORE_ADMISSION)).toBeInTheDocument();
      expect(saveButton()).toBeDisabled();
    });

    it("accepts a discharge on the day of admission, whatever the admission time", async () => {
      const { onSubmit } = renderForm();
      await fillRequired();
      fireEvent.change(admissionTimeBox(), { target: { value: "23:00" } });

      type(dischargeDateBox(), "03/02/2026");
      await save();

      expect(onSubmit).toHaveBeenCalledOnce();
    });

    it("rejects a Date Seen before the Discharge Date", async () => {
      renderForm();
      await fillRequired();
      type(dischargeDateBox(), "03/05/2026");

      type(dateSeenBox(), "03/04/2026");

      expect(screen.getByText(DATE_SEEN_BEFORE_DISCHARGE)).toBeInTheDocument();
      expect(saveButton()).toBeDisabled();
    });
  });

  describe("Date Seen", () => {
    it("waits for a Discharge Date", async () => {
      renderForm();

      expect(dateSeenBox()).toBeDisabled();
      expect(
        screen.getByText("Set a Discharge Date first."),
      ).toBeInTheDocument();

      type(dischargeDateBox(), "03/05/2026");

      expect(dateSeenBox()).toBeEnabled();
      expect(screen.queryByText("Set a Discharge Date first.")).toBeNull();
    });

    it("is cleared along with the Discharge Date", async () => {
      const { onSubmit } = renderForm();
      await fillRequired();
      type(dischargeDateBox(), "03/05/2026");
      type(dateSeenBox(), "03/06/2026");

      type(dischargeDateBox(), "");
      await save();

      expect(dateSeenBox()).toHaveValue("");
      expect(onSubmit.mock.lastCall![0]).toMatchObject({
        dischargeDate: undefined,
        dateSeen: undefined,
      });
    });
  });

  describe("editing", () => {
    const initialValues = {
      patient: jane,
      facilityType: "HOSPITAL",
      facility: FACILITY_OPTIONS.HOSPITAL[1],
      type: "ER",
      admissionDate: "2026-03-02T10:30:00",
      dx: DX_OPTIONS[1],
      notificationSource: "FAX",
      dateNotified: "2026-03-03T00:00:00",
      dischargeDate: "2026-03-05T00:00:00",
      dischargeTo: "Home",
      dateSeen: "2026-03-06T00:00:00",
      seenBy: "Dr. Ochoa",
      notes: "Stable",
    };

    it("starts from the admission's current values", () => {
      renderForm({ initialValues });

      expect(screen.getByTestId("patient")).toHaveTextContent("Jane Doe");
      expect(selects().facilityType).toHaveTextContent("HOSPITAL");
      expect(selects().facility).toHaveTextContent(
        FACILITY_OPTIONS.HOSPITAL[1],
      );
      expect(selects().type).toHaveTextContent("ER");
      expect(selects().dx).toHaveTextContent(DX_OPTIONS[1]);
      expect(selects().notificationSource).toHaveTextContent("FAX");
      expect(admissionDateBox()).toHaveValue("03/02/2026");
      expect(admissionTimeBox()).toHaveValue("10:30");
      expect(dateNotifiedBox()).toHaveValue("03/03/2026");
      expect(dischargeDateBox()).toHaveValue("03/05/2026");
      expect(dateSeenBox()).toHaveValue("03/06/2026");
      expect(screen.getByLabelText("Discharge To")).toHaveValue("Home");
      expect(screen.getByLabelText("Seen by")).toHaveValue("Dr. Ochoa");
      expect(screen.getByLabelText("Notes")).toHaveValue("Stable");
    });

    it("submits the unchanged values as they were", async () => {
      const { onSubmit } = renderForm({ initialValues });

      await save();

      expect(onSubmit).toHaveBeenCalledWith({
        patientID: "42",
        facilityType: "HOSPITAL",
        facility: FACILITY_OPTIONS.HOSPITAL[1],
        type: "ER",
        admissionDate: new Date(2026, 2, 2, 10, 30).toISOString(),
        dx: DX_OPTIONS[1],
        notificationSource: "FAX",
        dateNotified: new Date(2026, 2, 3).toISOString(),
        dischargeDate: new Date(2026, 2, 5).toISOString(),
        dischargeTo: "Home",
        dateSeen: new Date(2026, 2, 6).toISOString(),
        seenBy: "Dr. Ochoa",
        notes: "Stable",
      });
    });
  });

  it("shows it is saving and blocks a second submit until the save finishes", async () => {
    let finish!: () => void;
    renderForm({
      onSubmit: vi.fn<OnSubmit>(() => new Promise<void>((r) => (finish = r))),
    });
    await fillRequired();

    await save();

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await act(async () => finish());
    expect(saveButton()).toBeEnabled();
  });

  it("clears the patient and dates after a successful save", async () => {
    renderForm();
    await fillRequired();

    await save();

    expect(screen.getByTestId("patient")).toHaveTextContent("no patient");
    expect(admissionDateBox()).toHaveValue("");
    expect(dateNotifiedBox()).toHaveValue("");
  });

  it("keeps what was entered when the save fails, so it can be retried", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    renderForm({
      onSubmit: vi.fn<OnSubmit>(async () => Promise.reject(new Error("500"))),
    });
    await fillRequired();

    await save();

    expect(consoleError).toHaveBeenCalled();
    expect(screen.getByTestId("patient")).toHaveTextContent("Jane Doe");
    expect(admissionDateBox()).toHaveValue("03/02/2026");
    expect(saveButton()).toBeEnabled();
  });

  it("calls onCancel from the Cancel button", async () => {
    const { onCancel, onSubmit } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
