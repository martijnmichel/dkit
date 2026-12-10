export type ProvisionProgressStep =
  | "auth"
  | "template"
  | "project"
  | "deploy"
  | "domain"
  | "healthy"
  | "bootstrap"
  | "done";

export type ProvisionProgress = {
  step: ProvisionProgressStep;
  message: string;
  /** Optional link (e.g. Railway project dashboard) for the CLI to print once. */
  url?: string;
};

export type ProgressReporter = (event: ProvisionProgress) => void;

export type DirectusCredentials = {
  url: string;
  token: string;
  adminEmail: string;
  /** Present when we generated or know the password (shown once). */
  adminPassword?: string;
};

export type ProvisionedDirectus = DirectusCredentials & {
  host: "railway";
  projectId: string;
  environmentId: string;
  serviceId: string;
  dashboardUrl: string;
};

export type ProvisionDirectusInput = {
  /** Directory linked to the Railway project (`railway init`). */
  workdir: string;
  /** Human-readable project name. */
  name?: string;
  adminEmail?: string;
  adminPassword?: string;
  /** Prefer a fixed static token (tests). Otherwise a random one is generated. */
  staticToken?: string;
  onProgress?: ProgressReporter;
};

export type DirectusHost = {
  readonly id: string;
  provision(input: ProvisionDirectusInput): Promise<ProvisionedDirectus>;
};
