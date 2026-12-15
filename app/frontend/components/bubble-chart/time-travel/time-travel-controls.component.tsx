import React from "react";
import { BsInfoCircle } from "react-icons/bs";
import Spinner from "../../common/spinner.component";
import TimeTravelArticlePicker from "./time-travel-article-picker.component";
import TimeTravelMetricPicker from "./time-travel-metric-picker.component";
import { MIN_TIME_TRAVEL_YEAR } from "../../../utils/time-travel-vega";
import type { TimeTravelMetric } from "../../../types/time-travel.type";

export interface TimeTravelControlsProps {
  articleTitles: string[];
  selectedArticles: string[];
  onSelectedArticlesChange: (titles: string[]) => void;
  startYear: number;
  endYear: number;
  onStartYearChange: (year: number) => void;
  onEndYearChange: (year: number) => void;
  metrics: TimeTravelMetric[];
  onMetricsChange: (metrics: TimeTravelMetric[]) => void;
  onFetch: () => void;
  fetchLabel: string;
  fetchDisabled: boolean;
  fetching: boolean;
  fetchingNote: string | null;
}

const TimeTravelControls: React.FC<TimeTravelControlsProps> = ({
  articleTitles,
  selectedArticles,
  onSelectedArticlesChange,
  startYear,
  endYear,
  onStartYearChange,
  onEndYearChange,
  metrics,
  onMetricsChange,
  onFetch,
  fetchLabel,
  fetchDisabled,
  fetching,
  fetchingNote,
}) => {
  const maxYear = new Date().getFullYear();
  const years: number[] = [];
  for (let year = MIN_TIME_TRAVEL_YEAR; year <= maxYear; year += 1) {
    years.push(year);
  }

  return (
    <>
      <div className="Controls">
        <div className="YearRow">
          <span className="YearLabel">Years</span>
          <select
            className="SortSelect"
            aria-label="Start year"
            value={startYear}
            onChange={(e) => onStartYearChange(Number(e.target.value))}
          >
            {years
              .filter((year) => year < maxYear)
              .map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
          </select>
          <span>to</span>
          <select
            className="SortSelect"
            aria-label="End year"
            value={endYear}
            onChange={(e) => onEndYearChange(Number(e.target.value))}
          >
            {years
              .filter((year) => year > startYear)
              .map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
          </select>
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
              {fetchingNote}
            </span>
          )}
        </div>
      </div>

      <div className="Note">
        <span>
          Wikimedia's pageview data begins in July 2015, so earlier years can't
          be compared. Sizes are measured on 31 December of each year, or today
          for the current year.
        </span>
      </div>
    </>
  );
};

export default TimeTravelControls;
