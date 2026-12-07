import {
  DEFAULT_PRESET_ID,
  type ColumnPreset,
} from "@/components/data-table/column-presets";

export const ADMISSION_COLUMN_PRESETS: ColumnPreset[] = [
  {
    id: DEFAULT_PRESET_ID,
    label: "Default",
    columns: [
      "status",
      "type",
      "facility",
      "admissionDate",
      "dx",
      "dateNotified",
      "dischargeTo",
      "seen",
      "patientEngagement",
      "notes",
      "lastEdited",
    ],
  },
  {
    id: "intake",
    label: "Intake",
    columns: [
      "status",
      "type",
      "facility",
      "admissionDate",
      "dx",
      "dateNotified",
      "notes",
    ],
  },
  {
    id: "tcm",
    label: "TCM follow-up",
    columns: [
      "status",
      "facility",
      "admissionDate",
      "dischargeTo",
      "tcmDueDate",
      "seen",
      "patientEngagement",
    ],
  },
  {
    id: "readmissions",
    label: "Readmissions",
    columns: [
      "type",
      "facility",
      "admissionDate",
      "dx",
      "readmissionFlag",
      "nextAdmissionDate",
      "totalERVisits",
      "totalADMVisits",
      "countOfTransfers",
    ],
  },
  { id: "all", label: "All columns", columns: "all" },
];
