export type LeftExcerptFormat = "highlight" | "italic" | "bold" | "none";
export type CalloutType =
  | "quote"
  | "note"
  | "abstract"
  | "info"
  | "todo"
  | "tip"
  | "success"
  | "question"
  | "warning"
  | "failure"
  | "danger"
  | "bug"
  | "example";
export type ExportFormat = "quote" | "callout";

export interface SourcePosition {
  line: number;
  ch: number;
}

export interface SidecarSettings {
  leftExcerptFormat: LeftExcerptFormat;
  autoOpenSidecar: boolean;
  autoSaveSummaryFile: boolean;
  addBidirectionalLinks: boolean;
  summaryFontSize: number;
  exportFormat: ExportFormat;
  exportCalloutType: CalloutType;
  exportFolder: string;
}

export interface ExcerptEntry {
  id: string;
  kind: "excerpt" | "note";
  quote: string;
  sourceQuote?: string;
  sourceStart?: SourcePosition;
  createdAt?: number;
  note: string;
  noteOpen: boolean;
  sourceFormat?: LeftExcerptFormat;
}

export interface WorkbenchData {
  entries: ExcerptEntry[];
  summaryPath?: string;
  summaryHash?: string;
}

export interface SidecarPluginData {
  settings: SidecarSettings;
  workbenches: Record<string, WorkbenchData>;
}

export const DEFAULT_SETTINGS: SidecarSettings = {
  leftExcerptFormat: "highlight",
  autoOpenSidecar: false,
  autoSaveSummaryFile: true,
  addBidirectionalLinks: false,
  summaryFontSize: 14,
  exportFormat: "quote",
  exportCalloutType: "quote",
  exportFolder: "Sidecar Exports",
};

export function createEmptyWorkbench(): WorkbenchData {
  return {
    entries: [],
  };
}
