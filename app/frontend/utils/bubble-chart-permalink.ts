import type {
  ChartTab,
  TagMatchMode,
  XAxisKey,
  YAxisKey,
} from "../types/bubble-chart.type";
import { GRADE_KEYS } from "./bubble-chart-utils";
import { isIsoDate, shiftIsoDate, todayIsoDate } from "./date-utils";
import type {
  TimeTravelMetric,
  TimeTravelYAxisKey,
} from "../types/time-travel.type";
import {
  DEFAULT_TIME_TRAVEL_METRICS,
  MIN_TIME_TRAVEL_DATE,
  TIME_TRAVEL_X_AXIS_KEYS,
  TIME_TRAVEL_Y_AXIS_KEYS,
} from "./time-travel-vega";

export interface ChartUiState {
  xAxisKey: XAxisKey;
  xAxisMode: "ranked" | "scaled";
  yAxisKey: YAxisKey;
  yAxisScaleType: "linear" | "log";
  yAxisMin: string;
  yAxisMax: string;
  filterMoveRestriction: boolean;
  filterEditRestriction: boolean;
  centralityMin: number;
  centralityMax: number;
  includeNoCentrality: boolean;
  searchTerm: string;
  showLabels: boolean;
  colorMode: "assessment" | "single";
  selectedGrades: Record<string, boolean>;
  deselectedTags: string[];
  includeUntagged: boolean;
  tagMatchMode: TagMatchMode;
  excludedOutliers: string[];
  activeTab: ChartTab;
  timeTravelArticles: string[];
  timeTravelStartDate: string;
  timeTravelEndDate: string;
  timeTravelXAxisKey: XAxisKey;
  timeTravelXAxisMode: "ranked" | "scaled";
  timeTravelYAxisKey: TimeTravelYAxisKey;
  timeTravelYScaleType: "linear" | "log";
  timeTravelShowLabels: boolean;
  timeTravelMetrics: TimeTravelMetric[];
}

const TODAY = todayIsoDate();
const DEFAULT_TIME_TRAVEL_START_DATE = clampDate(
  shiftIsoDate(TODAY, { years: -5 }),
);

export const CENTRALITY_MIN = 1;
export const CENTRALITY_MAX = 10;

const X_AXIS_KEYS: XAxisKey[] = [
  "title",
  "publication_date",
  "linguistic_versions_count",
  "article_size",
  "lead_section_size",
  "talk_size",
  "warning_tags_count",
  "images_count",
];
const Y_AXIS_KEYS: YAxisKey[] = [
  "average_daily_views",
  "number_of_editors",
  "incoming_links_count",
];

export const DEFAULT_CHART_UI_STATE: ChartUiState = {
  xAxisKey: "title",
  xAxisMode: "ranked",
  yAxisKey: "number_of_editors",
  yAxisScaleType: "linear",
  yAxisMin: "",
  yAxisMax: "",
  filterMoveRestriction: false,
  filterEditRestriction: false,
  centralityMin: CENTRALITY_MIN,
  centralityMax: CENTRALITY_MAX,
  includeNoCentrality: true,
  searchTerm: "",
  showLabels: false,
  colorMode: "assessment",
  selectedGrades: Object.fromEntries(GRADE_KEYS.map((g) => [g, true])),
  deselectedTags: [],
  includeUntagged: true,
  tagMatchMode: "any",
  excludedOutliers: [],
  activeTab: "overview",
  timeTravelArticles: [],
  timeTravelStartDate: DEFAULT_TIME_TRAVEL_START_DATE,
  timeTravelEndDate: TODAY,
  timeTravelXAxisKey: "title",
  timeTravelXAxisMode: "ranked",
  timeTravelYAxisKey: "average_daily_views",
  timeTravelYScaleType: "linear",
  timeTravelShowLabels: false,
  timeTravelMetrics: DEFAULT_TIME_TRAVEL_METRICS,
};

const METRIC_PARAMS: Record<TimeTravelMetric, string> = {
  article_size: "size",
  edits_in_period: "edits",
  average_daily_views: "views",
  lead_section_size: "lead",
  talk_size: "talk",
};

const TAB_PARAMS: Record<string, ChartTab> = {
  lang: "languages",
  tt: "timeTravel",
};

function allGradesOn(selected: Record<string, boolean>): boolean {
  return GRADE_KEYS.every((g) => selected[g] !== false);
}

export function encodeChartState(state: ChartUiState): Record<string, string> {
  const params: Record<string, string> = {};

  if (state.xAxisKey !== "title") params.x = state.xAxisKey;
  if (state.xAxisMode !== "ranked") params.xm = state.xAxisMode;
  if (state.yAxisKey !== "number_of_editors") params.y = state.yAxisKey;
  if (state.yAxisScaleType !== "linear") params.ys = state.yAxisScaleType;
  if (state.yAxisMin.trim() !== "") params.ymin = state.yAxisMin.trim();
  if (state.yAxisMax.trim() !== "") params.ymax = state.yAxisMax.trim();
  if (state.filterMoveRestriction) params.mv = "1";
  if (state.filterEditRestriction) params.ed = "1";
  if (state.centralityMin !== CENTRALITY_MIN)
    params.cmin = String(state.centralityMin);
  if (state.centralityMax !== CENTRALITY_MAX)
    params.cmax = String(state.centralityMax);
  if (!state.includeNoCentrality) params.cna = "0";
  if (state.searchTerm.trim() !== "") params.q = state.searchTerm.trim();
  if (state.showLabels) params.lbl = "1";
  if (state.colorMode === "single") params.mono = "1";

  if (!allGradesOn(state.selectedGrades)) {
    const off = GRADE_KEYS.filter((g) => state.selectedGrades[g] === false);
    if (off.length) params.off = off.join(",");
  }

  // Tags are all-selected by default, so (like grades) we encode only the ones
  // the user turned off.
  if (state.deselectedTags.length)
    params.tagsoff = state.deselectedTags.join(",");

  if (!state.includeUntagged) params.untag = "0";

  if (state.tagMatchMode === "all") params.tagmatch = "all";

  if (state.excludedOutliers.length)
    params.trim = state.excludedOutliers.join("|");

  if (state.activeTab === "languages") params.tab = "lang";
  if (state.activeTab === "timeTravel") params.tab = "tt";

  if (state.timeTravelArticles.length)
    params.tta = state.timeTravelArticles.join("|");
  if (state.timeTravelStartDate !== DEFAULT_TIME_TRAVEL_START_DATE)
    params.ttS = state.timeTravelStartDate;
  if (state.timeTravelEndDate !== TODAY) params.ttE = state.timeTravelEndDate;
  if (state.timeTravelXAxisKey !== "title")
    params.ttx = state.timeTravelXAxisKey;
  if (state.timeTravelXAxisMode !== "ranked")
    params.ttxm = state.timeTravelXAxisMode;
  if (state.timeTravelYAxisKey !== "average_daily_views")
    params.tty = state.timeTravelYAxisKey;
  if (state.timeTravelYScaleType !== "linear")
    params.ttys = state.timeTravelYScaleType;
  if (state.timeTravelShowLabels) params.ttlbl = "1";
  const metricsParam = state.timeTravelMetrics
    .map((metric) => METRIC_PARAMS[metric])
    .join("|");
  if (
    metricsParam !==
    DEFAULT_TIME_TRAVEL_METRICS.map((metric) => METRIC_PARAMS[metric]).join("|")
  )
    params.ttm = metricsParam || "none";

  return params;
}

function clampDate(value: string): string {
  if (value < MIN_TIME_TRAVEL_DATE) return MIN_TIME_TRAVEL_DATE;
  if (value > TODAY) return TODAY;
  return value;
}

// Links made before dates were selectable store a bare year, which meant
// 31 December of that year.
function parseLinkDate(value: string | null): string | null {
  if (value === null) return null;
  if (/^\d{4}$/.test(value)) return clampDate(`${value}-12-31`);
  return isIsoDate(value) ? clampDate(value) : null;
}

function clampCentrality(value: number): number {
  if (!Number.isFinite(value)) return CENTRALITY_MIN;
  return Math.min(CENTRALITY_MAX, Math.max(CENTRALITY_MIN, Math.round(value)));
}

// Decode URL params back into a full, validated state. Unknown / malformed
// values silently fall back to their defaults.
export function decodeChartState(params: URLSearchParams): ChartUiState {
  const state: ChartUiState = {
    ...DEFAULT_CHART_UI_STATE,
    selectedGrades: { ...DEFAULT_CHART_UI_STATE.selectedGrades },
  };

  const x = params.get("x");
  if (x && (X_AXIS_KEYS as string[]).includes(x))
    state.xAxisKey = x as XAxisKey;

  const xm = params.get("xm");
  if (xm === "scaled" || xm === "ranked") state.xAxisMode = xm;
  if (state.xAxisKey === "title") state.xAxisMode = "ranked";

  const y = params.get("y");
  if (y && (Y_AXIS_KEYS as string[]).includes(y))
    state.yAxisKey = y as YAxisKey;

  const ys = params.get("ys");
  if (ys === "log" || ys === "linear") state.yAxisScaleType = ys;

  const ymin = params.get("ymin");
  if (ymin !== null && ymin.trim() !== "" && Number.isFinite(Number(ymin))) {
    state.yAxisMin = ymin.trim();
  }
  const ymax = params.get("ymax");
  if (ymax !== null && ymax.trim() !== "" && Number.isFinite(Number(ymax))) {
    state.yAxisMax = ymax.trim();
  }

  state.filterMoveRestriction = params.get("mv") === "1";
  state.filterEditRestriction = params.get("ed") === "1";

  const cmin = params.get("cmin");
  const cmax = params.get("cmax");
  if (cmin !== null) state.centralityMin = clampCentrality(Number(cmin));
  if (cmax !== null) state.centralityMax = clampCentrality(Number(cmax));
  if (state.centralityMin > state.centralityMax) {
    [state.centralityMin, state.centralityMax] = [
      state.centralityMax,
      state.centralityMin,
    ];
  }

  state.includeNoCentrality = params.get("cna") !== "0";

  const q = params.get("q");
  if (q) state.searchTerm = q;

  state.showLabels = params.get("lbl") === "1";

  state.colorMode = params.get("mono") === "1" ? "single" : "assessment";

  const off = params.get("off");
  if (off) {
    const offSet = new Set(off.split(","));
    for (const g of GRADE_KEYS) {
      if (offSet.has(g)) state.selectedGrades[g] = false;
    }
  }

  const tagsoff = params.get("tagsoff");
  state.deselectedTags = tagsoff ? tagsoff.split(",").filter(Boolean) : [];

  state.includeUntagged = params.get("untag") !== "0";

  state.tagMatchMode = params.get("tagmatch") === "all" ? "all" : "any";

  const trim = params.get("trim");
  state.excludedOutliers = trim ? trim.split("|").filter(Boolean) : [];

  const tab = params.get("tab");
  if (tab && TAB_PARAMS[tab]) state.activeTab = TAB_PARAMS[tab];

  const tta = params.get("tta");
  if (tta) {
    state.timeTravelArticles = tta.split("|").filter(Boolean);
  }

  state.timeTravelStartDate =
    parseLinkDate(params.get("ttS")) ?? state.timeTravelStartDate;
  state.timeTravelEndDate =
    parseLinkDate(params.get("ttE")) ?? state.timeTravelEndDate;
  if (state.timeTravelStartDate > state.timeTravelEndDate) {
    [state.timeTravelStartDate, state.timeTravelEndDate] = [
      state.timeTravelEndDate,
      state.timeTravelStartDate,
    ];
  }
  if (state.timeTravelStartDate === state.timeTravelEndDate) {
    if (state.timeTravelEndDate < TODAY) {
      state.timeTravelEndDate = shiftIsoDate(state.timeTravelEndDate, {
        days: 1,
      });
    } else {
      state.timeTravelStartDate = shiftIsoDate(state.timeTravelEndDate, {
        days: -1,
      });
    }
  }

  const ttx = params.get("ttx");
  if (ttx && (TIME_TRAVEL_X_AXIS_KEYS as string[]).includes(ttx))
    state.timeTravelXAxisKey = ttx as XAxisKey;

  const ttxm = params.get("ttxm");
  if (ttxm === "scaled" || ttxm === "ranked") state.timeTravelXAxisMode = ttxm;
  if (state.timeTravelXAxisKey === "title")
    state.timeTravelXAxisMode = "ranked";

  const tty = params.get("tty");
  if (tty && (TIME_TRAVEL_Y_AXIS_KEYS as string[]).includes(tty))
    state.timeTravelYAxisKey = tty as TimeTravelYAxisKey;

  const ttm = params.get("ttm");
  if (ttm !== null) {
    const codes = ttm.split("|");
    state.timeTravelMetrics = (
      Object.keys(METRIC_PARAMS) as TimeTravelMetric[]
    ).filter((metric) => codes.includes(METRIC_PARAMS[metric]));
  }

  const ttys = params.get("ttys");
  if (ttys === "log" || ttys === "linear") state.timeTravelYScaleType = ttys;

  state.timeTravelShowLabels = params.get("ttlbl") === "1";

  return state;
}
