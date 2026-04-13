export type ReviewStatus = "new" | "fetched" | "reviewed" | "failed";

export interface TableEntry {
  ticketId: string;
  title: string;
  sa: string;
  reviewStatus: string;
  registerDate: string;
  hldLink?: string;
  rowUrl?: string;
}

export interface TaskMeta extends TableEntry {
  tableUrl: string;
  taskUrl: string;
  fetchedAt: string;
}

export interface SourceRecord {
  requirement: {
    url: string;
    strategy: string;
    selector?: string;
  };
  hld: {
    url: string;
    strategy: string;
    selector?: string;
  };
}

export interface ManifestTaskRecord {
  ticketId: string;
  title: string;
  status: ReviewStatus;
  registerDate: string;
  reviewStatus: string;
  updatedAt: string;
  fetchedAt?: string;
  reviewedAt?: string;
  hldLink?: string;
}

export interface ManifestData {
  tasks: Record<string, ManifestTaskRecord>;
}

export interface ReviewResult {
  ticketId: string;
  generatedAt: string;
  model: string;
  summary: string;
  sections: Array<{
    title: string;
    verdict: "pass" | "risk" | "unknown";
    content: string;
  }>;
}

export interface RuntimeConfig {
  authDir: string;
  chromeProfileDir: string;
  remoteDebuggingPort: number;
  remoteDebuggingUrl: string;
  dataDir: string;
  taskDir: string;
  manifestPath: string;
  rulesDir: string;
  outputDir: string;
  dingtalkTableUrl: string;
  devTaskBaseUrl: string;
}

export type ReviewTargetStatus =
  | "ready"
  | "missing_meta"
  | "missing_requirement"
  | "missing_hld"
  | "missing_source"
  | "fetch_failed";

export interface ReviewTarget {
  ticketId: string;
  title: string;
  taskDir: string;
  status: ReviewTargetStatus;
  registerDate?: string;
  reviewStatus?: string;
  manifestStatus?: ReviewStatus;
  missingFiles: string[];
  ddlReviewApplied: boolean;
  inferredDialect?: "mysql" | "oracle" | "unknown";
}
