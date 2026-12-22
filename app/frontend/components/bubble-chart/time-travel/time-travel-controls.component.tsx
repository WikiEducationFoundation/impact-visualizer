import React from "react";
import { BsInfoCircle } from "react-icons/bs";
import Spinner from "../../common/spinner.component";
import TimeTravelArticlePicker from "./time-travel-article-picker.component";
import TimeTravelMetricPicker from "./time-travel-metric-picker.component";
import FetchProgressBar, {
  type FetchProgress,
} from "./fetch-progress-bar.component";
import { MIN_TIME_TRAVEL_DATE } from "../../../utils/time-travel-vega";
import { shiftIsoDate, todayIsoDate } from "../../../utils/date-utils";
import type { TimeTravelMetric } from "../../../types/time-travel.type";

export interface TimeTravelControlsProps {
  articleTitles: string[];
  selectedArticles: string[];
  onSelectedArticlesChange: (titles: string[]) => void;
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
  metrics: TimeTravelMetric[];
  onMetricsChange: (metrics: TimeTravelMetric[]) => void;
  onFetch: () => void;
  fetchLabel: string;
  fetchDisabled: boolean;
  fetching: boolean;
  fetchingNote: string | null;
  fetchProgress: FetchProgress;
}

function clampDate(value: string, min: string, max: string): string {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

const TimeTravelControls: React.FC<TimeTravelControlsProps> = ({
  articleTitles,
  selectedArticles,
  onSelectedArticlesChange,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  metrics,
  onMetricsChange,
  onFetch,
  fetchLabel,
  fetchDisabled,
  fetching,
  fetchingNote,
  fetchProgress,
}) => {
  const today = todayIsoDate();
  const latestStart = shiftIsoDate(today, { days: -1 });
  const earliestEnd = shiftIsoDate(startDate, { days: 1 });

  return (
    <>
      <div className="Controls">
        <div className="YearRow">
          <label className="YearField">
            <span className="YearLabel">Start date</span>
            <input
              type="date"
              className="SortSelect"
              value={startDate}
              min={MIN_TIME_TRAVEL_DATE}
              max={latestStart}
              onChange={(e) =>
                e.target.value &&
                onStartDateChange(
                  clampDate(e.target.value, MIN_TIME_TRAVEL_DATE, latestStart),
                )
              }
            />
          </label>
          <label className="YearField">
            <span className="YearLabel">End date</span>
            <input
              type="date"
              className="SortSelect"
              value={endDate}
              min={earliestEnd}
              max={today}
              onChange={(e) =>
                e.target.value &&
                onEndDateChange(clampDate(e.target.value, earliestEnd, today))
              }
            />
          </label>
        </div>

        <div className="PickerRow">
          <TimeTravelArticlePicker
            articleTitles={articleTitles}
            selected={selectedArticles}
            onChange={onSelectedArticlesChange}
          />
          <TimeTravelMetricPicker
            selected={metrics}
            onChange={onMetricsChange}
          />
        </div>

        <div className="FetchRow">
          <button
            type="button"
            className="FetchButton"
            disabled={fetchDisabled}
            onClick={onFetch}
          >
            {fetching ? "Fetching…" : fetchLabel}
          </button>
          {fetchingNote && (
            <span className="FetchingMore">
              <Spinner size="small" />
              {fetchingNote} {fetchProgress.done} / {fetchProgress.total}{" "}
              articles
              <FetchProgressBar progress={fetchProgress} />
            </span>
          )}
        </div>
      </div>

      <div className="Note">
        <span>
          Each article is measured as it was on each date, and daily views are
          averaged over the 30 days before it. Wikimedia's pageview data begins
          in July 2015, so the earliest date is 1 August 2015.
        </span>
      </div>
    </>
  );
};

export default TimeTravelControls;
