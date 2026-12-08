// The choices in the report windows, from src/data/report-options.json:
// what can be wrong with a room or a building, the floors, and the words
// shown for each report status. Edit the JSON to change them.

import reportOptions from "../data/report-options.json";
import type { ReportStatus } from "../store/reportsStore";

/** What can be wrong, for a room or for a building. */
export const REPORT_PROBLEMS: Record<"room" | "building", string[]> = reportOptions.problems;

export const REPORT_FLOORS: string[] = reportOptions.floors;

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = reportOptions.statusLabels;
