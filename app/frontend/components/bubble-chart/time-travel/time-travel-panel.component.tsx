import React, { useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { BsInfoCircle } from "react-icons/bs";
import type { Result } from "vega-embed";
import Spinner from "../../common/spinner.component";
import { formatIsoDate } from "../../../utils/date-utils";
import AxisControls from "../axis-controls.component";
import TimeTravelControls from "./time-travel-controls.component";
import TimeTravelBubblePanel from "./time-travel-bubble-panel.component";
import FetchProgressBar from "./fetch-progress-bar.component";
import type { XAxisKey } from "../../../types/bubble-chart.type";
import type {
  TimeTravelMetric,
  TimeTravelResponse,
  TimeTravelSnapshot,
  TimeTravelYAxisKey,
} from "../../../types/time-travel.type";
import {
  availableTimeTravelAxes,
  buildTimeTravelRows,
  buildTimeTravelSpec,
  computeSharedScales,
  locateArticle,
  TIME_TRAVEL_METRIC_OPTIONS,
} from "../../../utils/time-travel-vega";
import {
  batchKey,
  fetchTimeTravelBatch,
  planTimeTravelFetch,
  coverageByArticle,
  type TimeTravelBatch,
  type TimeTravelQuery,
} from "../../../utils/time-travel-query";
import type { ScreenPoint } from "../../../utils/time-travel-vega";
import { compareArticlesByPublicationDateAsc } from "../../../utils/bubble-chart-utils";

const FOUR_HOURS = 4 * 60 * 60 * 1000;

function metricLabels(metrics: TimeTravelMetric[]): string {
  return TIME_TRAVEL_METRIC_OPTIONS.filter((option) =>
    metrics.includes(option.value),
  )
    .map((option) => option.label.toLowerCase())
    .join(", ");
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function describeBatches(
  batches: TimeTravelBatch[],
  coverage: Map<string, Set<TimeTravelMetric>>,
  verb: string,
): string {
  const newArticles = new Set(
    batches.flatMap((batch) => batch.articles).filter((t) => !coverage.has(t)),
  );
  const newMetrics = new Set(
    batches
      .filter((batch) => batch.articles.some((t) => coverage.has(t)))
      .flatMap((batch) => batch.metrics),
  );
  if (newArticles.size && newMetrics.size) return `${verb} missing data`;
  if (newArticles.size)
    return `${verb} ${plural(newArticles.size, "more article")}`;
  return verb === "Adding"
    ? `${verb} ${metricLabels([...newMetrics])}`
    : `${verb} ${plural(newMetrics.size, "more value")}`;
}

export interface TimeTravelPanelProps {
  topicId: string | number;
  articleTitles: string[];
  publicationDates: Record<string, string | null>;
  selectedArticles: string[];
  onSelectedArticlesChange: (titles: string[]) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  metrics: TimeTravelMetric[];
  onMetricsChange: (metrics: TimeTravelMetric[]) => void;
  query: TimeTravelQuery | null;
  onFetch: () => void;
  xAxisKey: XAxisKey;
  onXAxisKeyChange: (key: XAxisKey) => void;
  xAxisMode: "ranked" | "scaled";
  onXAxisModeChange: (mode: "ranked" | "scaled") => void;
  yAxisKey: TimeTravelYAxisKey;
  onYAxisKeyChange: (key: TimeTravelYAxisKey) => void;
  yAxisScaleType: "linear" | "log";
  onYAxisScaleTypeChange: (type: "linear" | "log") => void;
  showLabels: boolean;
  onShowLabelsChange: (show: boolean) => void;
}

// Both panels are sorted by the end-date values so an article keeps the same
// horizontal slot on the left and the right.
function sortTitles(
  titles: string[],
  endSnapshots: Record<string, TimeTravelSnapshot | null>,
  xAxisKey: XAxisKey,
  publicationDates: Record<string, string | null>,
): string[] {
  if (xAxisKey === "title") return [...titles].sort();

  if (xAxisKey === "publication_date") {
    return [...titles].sort((a, b) =>
      compareArticlesByPublicationDateAsc(
        { article: a, publication_date: publicationDates[a] ?? null },
        { article: b, publication_date: publicationDates[b] ?? null },
      ),
    );
  }

  return [...titles].sort((a, b) => {
    const first = endSnapshots[a]?.[xAxisKey] ?? 0;
    const second = endSnapshots[b]?.[xAxisKey] ?? 0;
    if (first !== second) return first - second;
    return a.localeCompare(b);
  });
}

const TimeTravelPanel: React.FC<TimeTravelPanelProps> = ({
  topicId,
  articleTitles,
  publicationDates,
  selectedArticles,
  onSelectedArticlesChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  metrics,
  onMetricsChange,
  query,
  onFetch,
  xAxisKey,
  onXAxisKeyChange,
  xAxisMode,
  onXAxisModeChange,
  yAxisKey,
  onYAxisKeyChange,
  yAxisScaleType,
  onYAxisScaleTypeChange,
  showLabels,
  onShowLabelsChange,
}) => {
  const viewsRef = useRef<{ start: Result | null; end: Result | null }>({
    start: null,
    end: null,
  });
  const hoveredRef = useRef<string | null>(null);
  const [hovered, setHovered] = useState<{
    article: string;
    start: ScreenPoint | null;
    end: ScreenPoint | null;
  } | null>(null);

  const [progress, setProgress] = useState<Record<string, number>>({});

  const progressKey = (batch: TimeTravelBatch) =>
    `${topicId}::${query!.startDate}::${query!.endDate}::${batchKey(batch)}`;

  const batchResults = useQueries({
    queries: (query?.batches ?? []).map((batch) => ({
      queryKey: [
        "timeTravel",
        String(topicId),
        query!.startDate,
        query!.endDate,
        batchKey(batch),
      ],
      queryFn: ({ signal }: { signal: AbortSignal }) => {
        const key = progressKey(batch);
        return fetchTimeTravelBatch(
          topicId,
          batch,
          query!.startDate,
          query!.endDate,
          signal,
          (done) => setProgress((previous) => ({ ...previous, [key]: done })),
        );
      },
      enabled: batch.articles.length > 0,
      staleTime: FOUR_HOURS,
      gcTime: FOUR_HOURS,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  });

  const isFetching = batchResults.some((result) => result.isFetching);
  const error = batchResults.find((result) => result.error)?.error ?? null;
  const loadedKey = batchResults
    .map((result) => result.dataUpdatedAt)
    .join("|");

  const { data, loadedBatches } = useMemo(() => {
    let merged: TimeTravelResponse | null = null;
    const loaded: TimeTravelBatch[] = [];
    batchResults.forEach((result, index) => {
      if (!result.data || !query) return;
      loaded.push(query.batches[index]);
      const next: TimeTravelResponse = { ...(merged ?? {}) };
      for (const [title, dates] of Object.entries(result.data)) {
        const combined = { ...(next[title] ?? {}) };
        for (const [date, snapshot] of Object.entries(dates)) {
          const previous = combined[date] ?? null;
          combined[date] =
            snapshot && previous
              ? { ...previous, ...snapshot }
              : (snapshot ?? previous);
        }
        next[title] = combined;
      }
      merged = next;
    });
    return {
      data: merged as TimeTravelResponse | null,
      loadedBatches: loaded,
    };
  }, [loadedKey, query]);

  const coverage = useMemo(
    () => coverageByArticle(loadedBatches),
    [loadedBatches],
  );

  const displayedArticles = useMemo(
    () => selectedArticles.filter((title) => coverage.has(title)),
    [selectedArticles, coverage],
  );

  const loadedMetrics = useMemo(() => {
    const loaded = new Set<TimeTravelMetric>();
    for (const title of displayedArticles) {
      coverage.get(title)!.forEach((metric) => loaded.add(metric));
    }
    return [...loaded];
  }, [displayedArticles, coverage]);

  const visibleMetrics = useMemo(
    () => metrics.filter((metric) => loadedMetrics.includes(metric)),
    [metrics, loadedMetrics],
  );

  const axes = availableTimeTravelAxes(visibleMetrics, xAxisKey, yAxisKey);
  const effectiveXAxisKey = axes.xKey;
  const effectiveYAxisKey = axes.yKey;

  const panels = useMemo(() => {
    if (!data || !query || displayedArticles.length === 0) return null;

    const titles = displayedArticles;
    const startSnapshots: Record<string, TimeTravelSnapshot | null> = {};
    const endSnapshots: Record<string, TimeTravelSnapshot | null> = {};
    for (const title of titles) {
      startSnapshots[title] = data[title]?.[query.startDate] ?? null;
      endSnapshots[title] = data[title]?.[query.endDate] ?? null;
    }

    const ordered = sortTitles(
      titles,
      endSnapshots,
      effectiveXAxisKey,
      publicationDates,
    );

    const startRows = buildTimeTravelRows(
      ordered,
      startSnapshots,
      endSnapshots,
      publicationDates,
      false,
    );
    const endRows = buildTimeTravelRows(
      ordered,
      endSnapshots,
      startSnapshots,
      publicationDates,
      true,
    );

    const scales = computeSharedScales(
      [...startRows, ...endRows],
      effectiveYAxisKey,
    );

    let xDomain: [number, number] | [string, string] | null = null;
    if (xAxisMode === "scaled" && effectiveXAxisKey !== "title") {
      const values = [...startRows, ...endRows]
        .map((row) =>
          effectiveXAxisKey === "publication_date"
            ? row.publication_date
            : (row[effectiveXAxisKey] as number | null),
        )
        .filter((value) => value !== null && value !== undefined);
      if (values.length) {
        xDomain =
          effectiveXAxisKey === "publication_date"
            ? ([
                (values as string[]).slice().sort()[0],
                (values as string[]).slice().sort().reverse()[0],
              ] as [string, string])
            : ([
                Math.min(...(values as number[])),
                Math.max(...(values as number[])),
              ] as [number, number]);
      }
    }

    const common = {
      scales,
      xAxisKey: effectiveXAxisKey,
      xAxisMode,
      xDomain,
      yAxisKey: effectiveYAxisKey,
      yAxisScaleType,
      showLabels,
      visibleMetrics,
    };

    return {
      startDate: query.startDate,
      endDate: query.endDate,
      startRows,
      endRows,
      startSpec: buildTimeTravelSpec({ ...common, rows: startRows }),
      endSpec: buildTimeTravelSpec({ ...common, rows: endRows }),
    };
  }, [
    data,
    query,
    displayedArticles,
    publicationDates,
    effectiveXAxisKey,
    xAxisMode,
    effectiveYAxisKey,
    yAxisScaleType,
    showLabels,
    visibleMetrics,
  ]);

  const handleHover = (article: string | null) => {
    if (hoveredRef.current === article) return;
    hoveredRef.current = article;
    for (const embedded of [viewsRef.current.start, viewsRef.current.end]) {
      if (!embedded) continue;
      embedded.view.signal("hover_article", article);
      embedded.view.runAsync();
    }
    setHovered(
      article
        ? {
            article,
            start: locateArticle(viewsRef.current.start, article),
            end: locateArticle(viewsRef.current.end, article),
          }
        : null,
    );
  };

  const registerView = (panel: "start" | "end", view: Result | null) => {
    viewsRef.current[panel] = view;
    hoveredRef.current = null;
    setHovered(null);
  };

  const plan = planTimeTravelFetch(query, {
    articles: selectedArticles,
    startDate,
    endDate,
    metrics,
  });
  const fetchLabel =
    plan.type === "more"
      ? describeBatches(plan.batches, coverage, "Fetch")
      : "Fetch data";
  const pendingBatches = (query?.batches ?? []).filter(
    (_, index) => batchResults[index]?.isFetching,
  );
  const fetchProgress = {
    done: pendingBatches.reduce(
      (sum, batch) => sum + (progress[progressKey(batch)] ?? 0),
      0,
    ),
    total: pendingBatches.reduce(
      (sum, batch) => sum + batch.articles.length,
      0,
    ),
  };
  const fetchingNote =
    isFetching && panels && pendingBatches.length
      ? `${describeBatches(pendingBatches, coverage, "Adding")}…`
      : null;

  return (
    <div className="TimeTravel">
      <div className="Explainer">
        <BsInfoCircle size={24} aria-hidden="true" />
        <span>
          Time travel compares the same articles at two points in time. Pick two
          dates and the values you want, then hover an article to read its stats
          for both dates at once.
        </span>
      </div>

      <TimeTravelControls
        articleTitles={articleTitles}
        selectedArticles={selectedArticles}
        onSelectedArticlesChange={onSelectedArticlesChange}
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={onStartDateChange}
        onEndDateChange={onEndDateChange}
        metrics={metrics}
        onMetricsChange={onMetricsChange}
        onFetch={onFetch}
        fetchLabel={fetchLabel}
        fetchDisabled={plan.type === "none" || isFetching}
        fetching={isFetching}
        fetchingNote={fetchingNote}
        fetchProgress={fetchProgress}
      />

      {panels && (
        <AxisControls
          idPrefix="timetravel"
          hideYAxisRange
          xAxisOptions={axes.xOptions}
          yAxisOptions={axes.yOptions}
          yAxisKey={effectiveYAxisKey}
          onYAxisKeyChange={onYAxisKeyChange}
          yAxisScaleType={yAxisScaleType}
          onYAxisScaleTypeChange={onYAxisScaleTypeChange}
          yAxisMinInput=""
          onYAxisMinInputChange={() => undefined}
          yAxisMaxInput=""
          onYAxisMaxInputChange={() => undefined}
          yAxisAutoDomain={{ min: null, max: null }}
          xAxisKey={effectiveXAxisKey}
          onXAxisKeyChange={onXAxisKeyChange}
          xAxisMode={xAxisMode}
          onXAxisModeChange={onXAxisModeChange}
        />
      )}

      {panels && (
        <div className="DisplayOptions">
          <label className="ShowLabels">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => onShowLabelsChange(e.target.checked)}
            />
            <span>Show labels</span>
          </label>
        </div>
      )}

      {!panels && !isFetching && !error && (
        <div className="Panels--empty">
          Pick articles and choose two dates, then select Fetch data.
        </div>
      )}

      {isFetching && !panels && (
        <div className="Panels--loading">
          <Spinner size="large" />
          <div>
            Fetching {query && formatIsoDate(query.startDate)} and{" "}
            {query && formatIsoDate(query.endDate)} snapshots from Wikipedia…{" "}
            {fetchProgress.done} / {fetchProgress.total} articles
          </div>
          <FetchProgressBar progress={fetchProgress} />
        </div>
      )}

      {error && !isFetching && (
        <div className="Panels--error">
          Failed to load time travel data. Please try again later.
        </div>
      )}

      {panels && (
        <>
          <div className="Panels">
            <TimeTravelBubblePanel
              label={formatIsoDate(panels.startDate)}
              otherLabel={formatIsoDate(panels.endDate)}
              spec={panels.startSpec}
              rows={panels.startRows}
              showChange={panels.startDate > panels.endDate}
              visibleMetrics={visibleMetrics}
              hoveredArticle={hovered?.article ?? null}
              hoveredPosition={hovered?.start ?? null}
              onHover={handleHover}
              onReady={(view) => registerView("start", view)}
            />
            <TimeTravelBubblePanel
              label={formatIsoDate(panels.endDate)}
              otherLabel={formatIsoDate(panels.startDate)}
              spec={panels.endSpec}
              rows={panels.endRows}
              showChange={panels.endDate > panels.startDate}
              visibleMetrics={visibleMetrics}
              hoveredArticle={hovered?.article ?? null}
              hoveredPosition={hovered?.end ?? null}
              onHover={handleHover}
              onReady={(view) => registerView("end", view)}
            />
          </div>

          <div className="Footnote">
            * Bubbles are drawn from article, lead section and discussion page
            sizes on each date. Hovering an article opens its stats for both
            dates at once. Quality assessment is not shown here because
            Wikipedia only publishes present-day grades.
          </div>
        </>
      )}
    </div>
  );
};

export default TimeTravelPanel;
