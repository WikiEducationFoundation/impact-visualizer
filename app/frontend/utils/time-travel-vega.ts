import type { Result, VisualizationSpec } from "vega-embed";
import type { AxisOption, XAxisKey } from "../types/bubble-chart.type";
import type {
  TimeTravelMetric,
  TimeTravelRow,
  TimeTravelSnapshot,
  TimeTravelYAxisKey,
} from "../types/time-travel.type";
import { MAX_CIRCLE_RADIUS } from "./bubble-chart-vega";
import { SINGLE_COLOR_PALETTE, xAxisTitleForKey } from "./bubble-chart-utils";
import { METRIC_DEFINITIONS } from "./metric-definitions";

export const MIN_TIME_TRAVEL_DATE = "2015-08-01";
export const PANEL_HEIGHT = 480;

export const TIME_TRAVEL_X_AXIS_KEYS: XAxisKey[] = [
  "title",
  "publication_date",
  "article_size",
  "lead_section_size",
  "talk_size",
];

export const TIME_TRAVEL_X_AXIS_OPTIONS: AxisOption<XAxisKey>[] = [
  { value: "title", label: "Article title (A-Z)" },
  { value: "publication_date", label: "Creation date (Old-New)" },
  { value: "article_size", label: "Article size (Small-Large)" },
  { value: "lead_section_size", label: "Lead section size (Small-Large)" },
  { value: "talk_size", label: "Discussion page size (Small-Large)" },
];

export const TIME_TRAVEL_Y_AXIS_KEYS: TimeTravelYAxisKey[] = [
  "average_daily_views",
  "article_size",
  "edits_in_period",
];

export const TIME_TRAVEL_Y_AXIS_OPTIONS: AxisOption<TimeTravelYAxisKey>[] = [
  { value: "average_daily_views", label: "Avg daily views" },
  { value: "article_size", label: "Article size" },
  { value: "edits_in_period", label: "Edits in period" },
];

export const TIME_TRAVEL_METRIC_OPTIONS: {
  value: TimeTravelMetric;
  label: string;
  description: string;
}[] = [
  {
    value: "article_size",
    label: "Article size",
    description: METRIC_DEFINITIONS.articleSize,
  },
  {
    value: "edits_in_period",
    label: "Edits in period",
    description: "How many times the article was edited between the two dates.",
  },
  {
    value: "average_daily_views",
    label: "Daily views",
    description:
      "The average number of times the article is viewed per day over the 30 days before each date.",
  },
  {
    value: "lead_section_size",
    label: "Lead section size",
    description: METRIC_DEFINITIONS.leadSectionSize,
  },
  {
    value: "talk_size",
    label: "Discussion page size",
    description: METRIC_DEFINITIONS.talkSize,
  },
];

export const TIME_TRAVEL_METRICS: TimeTravelMetric[] =
  TIME_TRAVEL_METRIC_OPTIONS.map((option) => option.value);

export const DEFAULT_TIME_TRAVEL_METRICS: TimeTravelMetric[] =
  TIME_TRAVEL_METRICS;

const Y_AXIS_FALLBACK_ORDER: TimeTravelYAxisKey[] = [
  "average_daily_views",
  "edits_in_period",
  "article_size",
];

function isAvailable(key: string, visibleMetrics: TimeTravelMetric[]): boolean {
  return (
    !(TIME_TRAVEL_METRICS as string[]).includes(key) ||
    visibleMetrics.includes(key as TimeTravelMetric)
  );
}

export function availableTimeTravelAxes(
  visibleMetrics: TimeTravelMetric[],
  xAxisKey: XAxisKey,
  yAxisKey: TimeTravelYAxisKey,
) {
  const xOptions = TIME_TRAVEL_X_AXIS_OPTIONS.filter((option) =>
    isAvailable(option.value, visibleMetrics),
  );
  const yOptions = TIME_TRAVEL_Y_AXIS_OPTIONS.filter((option) =>
    isAvailable(option.value, visibleMetrics),
  );
  return {
    xOptions,
    yOptions,
    xKey: isAvailable(xAxisKey, visibleMetrics) ? xAxisKey : "title",
    yKey: isAvailable(yAxisKey, visibleMetrics)
      ? yAxisKey
      : (Y_AXIS_FALLBACK_ORDER.find((key) =>
          isAvailable(key, visibleMetrics),
        ) ?? "article_size"),
  };
}

const Y_AXIS_TITLES: Record<TimeTravelYAxisKey, string> = {
  average_daily_views: "avg daily visits",
  article_size: "article size (bytes)",
  edits_in_period: "edits in period",
};

const SIZE_RANGES = {
  talk_size: [50, 1500] as [number, number],
  lead_section_size: [30, 800] as [number, number],
  article_size: [20, 600] as [number, number],
};

type SizeField = keyof typeof SIZE_RANGES;

export type SharedScales = {
  sizeDomains: Record<SizeField, [number, number]>;
  yDomain: { min: number; max: number };
};

// Both panels must share every scale, or the same value renders at a different
// height and radius on each side and the comparison is meaningless.
export function computeSharedScales(
  rows: TimeTravelRow[],
  yAxisKey: TimeTravelYAxisKey,
): SharedScales {
  const present = rows.filter((row) => row.exists);
  const maxOf = (field: SizeField) =>
    Math.max(1, ...present.map((row) => row[field] ?? 0));
  const yValues = present
    .map((row) => row[yAxisKey])
    .filter(
      (value): value is number => value !== null && Number.isFinite(value),
    );

  return {
    sizeDomains: {
      talk_size: [0, maxOf("talk_size")],
      lead_section_size: [0, maxOf("lead_section_size")],
      article_size: [0, maxOf("article_size")],
    },
    yDomain: {
      min: yValues.length ? Math.min(...yValues) : 0,
      max: yValues.length ? Math.max(...yValues) : 1000,
    },
  };
}

export function buildTimeTravelRows(
  titles: string[],
  snapshots: Record<string, TimeTravelSnapshot | null>,
  otherSnapshots: Record<string, TimeTravelSnapshot | null>,
  publicationDates: Record<string, string | null>,
  isEndPanel: boolean,
): TimeTravelRow[] {
  return titles.map((title, index) => {
    const snapshot = snapshots[title] ?? null;
    const otherSnapshot = otherSnapshots[title] ?? null;
    const endSnapshot = isEndPanel ? snapshot : otherSnapshot;
    const editsInPeriod = endSnapshot?.edits_in_period ?? null;
    return {
      article: title,
      idx: index + 1,
      exists: snapshot !== null,
      publication_date: publicationDates[title] ?? null,
      article_size: snapshot?.article_size ?? null,
      lead_section_size: snapshot?.lead_section_size ?? null,
      talk_size: snapshot?.talk_size ?? null,
      average_daily_views: snapshot?.average_daily_views ?? null,
      edits_in_period: snapshot && (isEndPanel ? editsInPeriod : 0),
      edits_in_period_capped: endSnapshot?.edits_in_period_capped ?? false,
      other_article_size: otherSnapshots[title]?.article_size ?? null,
      other_lead_section_size: otherSnapshots[title]?.lead_section_size ?? null,
      other_talk_size: otherSnapshots[title]?.talk_size ?? null,
      other_average_daily_views:
        otherSnapshots[title]?.average_daily_views ?? null,
      other_edits_in_period: otherSnapshot && (isEndPanel ? 0 : editsInPeriod),
      bubble_article_color: SINGLE_COLOR_PALETTE.article,
      bubble_lead_color: SINGLE_COLOR_PALETTE.lead,
      bubble_talk_color: SINGLE_COLOR_PALETTE.talk,
    };
  });
}

export type ScreenPoint = { x: number; y: number };

function findSceneItem(
  scene: any,
  article: string,
  dx: number,
  dy: number,
): ScreenPoint | null {
  if (scene.marktype === "group") {
    for (const group of scene.items ?? []) {
      for (const child of group.items ?? []) {
        const hit = findSceneItem(
          child,
          article,
          dx + (group.x ?? 0),
          dy + (group.y ?? 0),
        );
        if (hit) return hit;
      }
    }
    return null;
  }
  for (const item of scene.items ?? []) {
    if (item.datum?.article === article && typeof item.x === "number") {
      return { x: dx + item.x, y: dy + item.y };
    }
  }
  return null;
}

export function locateArticle(
  embedded: Result | null,
  article: string,
): ScreenPoint | null {
  if (!embedded) return null;
  const scenegraph = embedded.view.scenegraph() as any;
  const point = findSceneItem(scenegraph.root, article, 0, 0);
  const canvas = embedded.view.container()?.querySelector("canvas");
  if (!point || !canvas) return null;
  const rect = canvas.getBoundingClientRect();
  const [originX, originY] = embedded.view.origin();
  return { x: rect.left + originX + point.x, y: rect.top + originY + point.y };
}

function yScaleSpec(
  yDomain: SharedScales["yDomain"],
  scaleType: "linear" | "log",
) {
  if (scaleType === "log") {
    const min = yDomain.min > 0 ? yDomain.min : 1;
    return {
      type: "log" as const,
      domainMin: Math.max(1, min) * 0.6,
      domainMax: Math.max(yDomain.max, 1) * 1.8,
    };
  }
  const span = Math.max(yDomain.max - yDomain.min, 1);
  const pad = (MAX_CIRCLE_RADIUS * span) / PANEL_HEIGHT;
  return {
    domainMin: Math.max(0, yDomain.min - pad),
    domainMax: yDomain.max + pad,
  };
}

function sizeEncoding(field: SizeField, scales: SharedScales) {
  return {
    field,
    type: "quantitative" as const,
    scale: {
      type: "sqrt" as const,
      domain: scales.sizeDomains[field],
      range: SIZE_RANGES[field],
    },
  };
}

const DIMMED_OPACITY = 0.12;

function opacityEncoding(base: number) {
  return {
    condition: [
      {
        test: "!hover_article || hover_article === datum.article",
        value: base,
      },
    ],
    value: DIMMED_OPACITY,
  };
}

export function buildTimeTravelSpec({
  rows,
  scales,
  xAxisKey,
  xAxisMode,
  xDomain,
  yAxisKey,
  yAxisScaleType,
  showLabels,
  visibleMetrics,
}: {
  rows: TimeTravelRow[];
  scales: SharedScales;
  xAxisKey: XAxisKey;
  xAxisMode: "ranked" | "scaled";
  xDomain: [number, number] | [string, string] | null;
  yAxisKey: TimeTravelYAxisKey;
  yAxisScaleType: "linear" | "log";
  showLabels: boolean;
  visibleMetrics: TimeTravelMetric[];
}): VisualizationSpec {
  const isScaledMode = xAxisMode === "scaled" && xAxisKey !== "title";

  const xEncoding: any = isScaledMode
    ? {
        field: xAxisKey,
        type: xAxisKey === "publication_date" ? "temporal" : "quantitative",
        axis: {
          title: xAxisTitleForKey(xAxisKey).scaled,
          labels: true,
          ticks: true,
          grid: true,
        },
      }
    : {
        field: "idx",
        type: "quantitative",
        axis: {
          title: xAxisTitleForKey(xAxisKey).ranked,
          labels: false,
          ticks: false,
          grid: false,
        },
      };

  xEncoding.scale = {
    padding: MAX_CIRCLE_RADIUS,
    ...(xDomain ? { domain: xDomain } : {}),
  };

  const yScale = yScaleSpec(scales.yDomain, yAxisScaleType);
  const yEncoding = {
    field: "y_pos",
    type: "quantitative" as const,
    scale: yScale,
    axis: { title: Y_AXIS_TITLES[yAxisKey] },
  };

  const existing = [{ filter: "datum.exists" }];
  const missing = [{ filter: "!datum.exists" }];

  return {
    $schema: "https://vega.github.io/schema/vega-lite/v5.json",
    height: PANEL_HEIGHT,
    width: "container",
    background: "#ffffff",
    data: { name: "main", values: rows },
    config: { legend: { disable: true } },
    resolve: { scale: { size: "independent" } },
    params: [{ name: "hover_article", value: null }],
    transform: [
      {
        calculate:
          yAxisScaleType === "log"
            ? `datum.exists ? max(datum.${yAxisKey} || 0, ${yScale.domainMin}) : ${yScale.domainMin}`
            : `datum.exists ? datum.${yAxisKey} : ${yScale.domainMin}`,
        as: "y_pos",
      },
    ],
    encoding: { x: xEncoding },
    layer: [
      {
        mark: { type: "circle", opacity: 0, cursor: "pointer" },
        params: [
          {
            name: "highlight",
            select: {
              type: "point" as const,
              fields: ["article"],
              on: { type: "pointerover", throttle: 50 } as any,
              clear: "pointerout",
            },
          },
        ],
        encoding: {
          y: yEncoding,
          size: { value: 1500 },
        },
      },
      ...(visibleMetrics.includes("talk_size")
        ? [
            {
              transform: existing,
              mark: { type: "circle" as const, fill: null, strokeWidth: 1.5 },
              encoding: {
                y: yEncoding,
                size: sizeEncoding("talk_size", scales),
                stroke: {
                  field: "bubble_talk_color",
                  type: "nominal" as const,
                  scale: null,
                  legend: null,
                },
                opacity: opacityEncoding(1),
              },
            },
          ]
        : []),
      ...(visibleMetrics.includes("lead_section_size")
        ? [
            {
              transform: existing,
              mark: { type: "circle" as const },
              encoding: {
                y: yEncoding,
                size: sizeEncoding("lead_section_size", scales),
                fill: {
                  field: "bubble_lead_color",
                  type: "nominal" as const,
                  scale: null,
                  legend: null,
                },
                opacity: opacityEncoding(0.8),
              },
            },
          ]
        : []),
      {
        transform: existing,
        mark: {
          type: "circle",
          stroke: "white",
          strokeWidth: 1,
        },
        encoding: {
          y: yEncoding,
          size: visibleMetrics.includes("article_size")
            ? sizeEncoding("article_size", scales)
            : { value: 120 },
          fill: {
            field: "bubble_article_color",
            type: "nominal",
            scale: null,
            legend: null,
          },
          opacity: opacityEncoding(1),
        },
      },
      {
        transform: missing,
        mark: {
          type: "point",
          shape: "circle",
          filled: false,
          stroke: "#bdbdbd",
          strokeDash: [3, 3],
          strokeWidth: 1.5,
          size: 400,
        },
        encoding: {
          y: yEncoding,
          opacity: opacityEncoding(1),
        },
      },
      {
        transform: missing,
        mark: {
          type: "text",
          dy: 22,
          fontSize: 10,
          fill: "#9e9e9e",
          baseline: "top",
        },
        encoding: {
          y: yEncoding,
          text: { value: "non-existent" },
          opacity: opacityEncoding(1),
        },
      },
      ...(showLabels
        ? [
            {
              transform: existing,
              mark: {
                type: "text" as const,
                dy: -26,
                fontSize: 10,
                fill: "#444",
                limit: 90,
              },
              encoding: {
                y: yEncoding,
                text: { field: "article", type: "nominal" as const },
                opacity: opacityEncoding(1),
              },
            },
          ]
        : []),
    ],
  } as VisualizationSpec;
}
