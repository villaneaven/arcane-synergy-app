import * as React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PatientForm } from "@/components/patient-form";
import { PCP_OPTIONS } from "@/lib/patient-options";

type OnSubmit = React.ComponentProps<typeof PatientForm>["onSubmit"];

function renderForm(
  props: Partial<React.ComponentProps<typeof PatientForm>> = {},
) {
  const onSubmit = vi.fn<OnSubmit>(async () => {});
  const onCancel = vi.fn();
  render(<PatientForm onSubmit={onSubmit} onCancel={onCancel} {...props} />);
  return {
    onSubmit: (props.onSubmit as typeof onSubmit) ?? onSubmit,
    onCancel,
  };
}

const selects = () => {
  const [group, insurance, pcp, clinic] = screen.getAllByRole("combobox");
  return { group, insurance, pcp, clinic };
};

async function choose(trigger: HTMLElement, option: string) {
  await userEvent.click(trigger);
  await userEvent.click(screen.getByRole("option", { name: option }));
}

const dobBox = () => screen.getByPlaceholderText("MM/DD/YYYY");
const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Save changes" }));

describe("PatientForm", { timeout: 20_000 }, () => {
  it("submits what was entered", async () => {
    const { onSubmit } = renderForm();

    await userEvent.type(screen.getByLabelText("First Name"), "Ada");
    await userEvent.type(screen.getByLabelText("Last Name"), "Lovelace");
    await userEvent.type(screen.getByLabelText("MRN"), "MRN-7");
    fireEvent.change(dobBox(), { target: { value: "03/12/1975" } });
    await choose(selects().group, "DMC");
    await choose(selects().insurance, "AETNA");
    await choose(selects().pcp, PCP_OPTIONS.DMC[0]);
    await choose(selects().clinic, "EMC");
    await save();

    expect(onSubmit).toHaveBeenCalledWith({
      firstName: "Ada",
      lastName: "Lovelace",
      dob: new Date(1975, 2, 12).toISOString(),
      mrn: "MRN-7",
      group: "DMC",
      insurance: "AETNA",
      pcp: PCP_OPTIONS.DMC[0],
      clinic: "EMC",
    });
  });

  it("starts the date of birth at 01/01/1990", async () => {
    const { onSubmit } = renderForm();

    expect(dobBox()).toHaveValue("01/01/1990");
    await save();

    expect(onSubmit.mock.lastCall![0].dob).toBe(
      new Date(1990, 0, 1).toISOString(),
    );
  });

  // KNOWN BUG: the box is read with `new Date(text)`, which turns a half-typed
  // "03/1" into March 1, 2001, so saving mid-edit stores a DOB nobody entered.
  // The admission form's DatePickerInput parses strictly; this form should
  // too. `it.fails` passes while the bug exists; drop `.fails` once it's fixed.
  it.fails(
    "doesn't save a date of birth guessed from a half-typed one",
    async () => {
      const { onSubmit } = renderForm();

      fireEvent.change(dobBox(), { target: { value: "03/1" } });
      await save();

      expect(onSubmit.mock.lastCall![0].dob).not.toBe(
        new Date(2001, 2, 1).toISOString(),
      );
    },
  );

  it("only offers a PCP once a group is chosen, from that group's list", async () => {
    renderForm();

    expect(selects().pcp).toBeDisabled();
    await choose(selects().group, "DMC");
    expect(selects().pcp).toBeEnabled();

    await userEvent.click(selects().pcp);
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(PCP_OPTIONS.DMC);
  });

  it("clears the PCP when the group changes", async () => {
    const { onSubmit } = renderForm();

    await choose(selects().group, "DMC");
    await choose(selects().pcp, PCP_OPTIONS.DMC[0]);
    await choose(selects().group, "PJP");
    await save();

    expect(onSubmit.mock.lastCall![0]).toMatchObject({ group: "PJP", pcp: "" });
  });

  describe("editing", () => {
    const initialValues = {
      patientID: "7",
      firstName: "Ada",
      lastName: "Lovelace",
      dob: "1980-01-15T00:00:00",
      mrn: "MRN-7",
      group: "DMC",
      insurance: "AETNA",
      pcp: PCP_OPTIONS.DMC[1],
      clinic: "EMC",
    };

    it("starts from the patient's current values", () => {
      renderForm({ initialValues });

      expect(screen.getByLabelText("First Name")).toHaveValue("Ada");
      expect(screen.getByLabelText("Last Name")).toHaveValue("Lovelace");
      expect(screen.getByLabelText("MRN")).toHaveValue("MRN-7");
      expect(dobBox()).toHaveValue("01/15/1980");
      expect(selects().group).toHaveTextContent("DMC");
      expect(selects().insurance).toHaveTextContent("AETNA");
      expect(selects().pcp).toHaveTextContent(PCP_OPTIONS.DMC[1]);
      expect(selects().clinic).toHaveTextContent("EMC");
    });

    it("submits the patient's id with the unchanged values", async () => {
      const { onSubmit } = renderForm({ initialValues });

      await save();

      expect(onSubmit).toHaveBeenCalledWith({
        ...initialValues,
        dob: new Date(1980, 0, 15).toISOString(),
      });
    });
  });

  it("shows it is saving and blocks a second submit until the save finishes", async () => {
    let finish!: () => void;
    const onSubmit = vi.fn<OnSubmit>(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    renderForm({ onSubmit });

    await save();

    expect(screen.getByRole("button", { name: "Saving..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();

    await act(async () => finish());

    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });

  it("resets the date of birth and selects after a successful save", async () => {
    renderForm();

    fireEvent.change(dobBox(), { target: { value: "03/12/1975" } });
    await choose(selects().group, "DMC");
    await choose(selects().clinic, "EMC");
    await save();

    expect(dobBox()).toHaveValue("01/01/1990");
    expect(selects().group).toHaveTextContent("Select a group");
    expect(selects().clinic).toHaveTextContent("Select a clinic");
  });

  it("calls onCancel from the Cancel button", async () => {
    const { onCancel, onSubmit } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
