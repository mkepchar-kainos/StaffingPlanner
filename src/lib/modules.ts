export const MODULES = [
  { id: "integrations", label: "Integrations" },
  { id: "data-conversion", label: "Data Conversion" },
  { id: "reporting", label: "Reporting" },
] as const;

export type ModuleId = (typeof MODULES)[number]["id"];
export const DEFAULT_MODULE: ModuleId = "integrations";
export const MODULE_COOKIE = "module";

export const isModule = (v: unknown): v is ModuleId => MODULES.some((m) => m.id === v);
export const moduleLabel = (id: ModuleId) => MODULES.find((m) => m.id === id)!.label;

/** Starting skill lists for a module's own database; editable on the Skills page. */
export const MODULE_SKILLS: Record<ModuleId, string[]> = {
  integrations: [
    "Integration Lead", "Integration Architect", "Studio", "Third Party Payroll", "Benefits",
    "Orchestrate", "BIRT", "Paradox", "PSA", "Financials", "HCM",
  ],
  "data-conversion": [
    "Data Conversion Lead", "EIB", "Data Mapping", "Data Validation", "Cutover Planning", "SQL",
    "Worker Data", "Payroll Data", "Benefits Data", "Financial Data", "Time & Absence Data",
  ],
  reporting: [
    "Reporting Lead", "Advanced Reports", "Composite Reports", "Matrix Reports", "Calculated Fields",
    "Prism Analytics", "Dashboards", "Discovery Boards", "Report Security", "HCM Reporting", "Financials Reporting",
  ],
};

/** Integrations keeps the original file so existing data is untouched. */
export const moduleFile = (id: ModuleId) =>
  id === "integrations" ? (process.env.DATA_FILE ?? "data/db.json") : `data/db-${id}.json`;
