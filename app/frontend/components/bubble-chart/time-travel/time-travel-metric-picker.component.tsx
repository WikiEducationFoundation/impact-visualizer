import React, { useState } from "react";
import {
  TIME_TRAVEL_METRIC_OPTIONS,
  TIME_TRAVEL_METRICS,
} from "../../../utils/time-travel-vega";
import type { TimeTravelMetric } from "../../../types/time-travel.type";

export interface TimeTravelMetricPickerProps {
  selected: TimeTravelMetric[];
  onChange: (next: TimeTravelMetric[]) => void;
}

const TimeTravelMetricPicker: React.FC<TimeTravelMetricPickerProps> = ({
  selected,
  onChange,
}) => {
  const [onlySelected, setOnlySelected] = useState<boolean>(false);

  const toggle = (metric: TimeTravelMetric) => {
    const next = selected.includes(metric)
      ? selected.filter((m) => m !== metric)
      : [...selected, metric];
    onChange(TIME_TRAVEL_METRICS.filter((m) => next.includes(m)));
  };

  const visibleOptions = TIME_TRAVEL_METRIC_OPTIONS.filter(
    (option) => !onlySelected || selected.includes(option.value),
  );

  return (
    <div className="TimeTravelBox TimeTravelBox--values">
      <div className="BoxHead">
        <span>Values</span>
        <span className="BoxCount">
          {selected.length} of {TIME_TRAVEL_METRICS.length}
        </span>
        <div className="BoxActions">
          <button
            type="button"
            className={`ResetLink BoxToggle ${onlySelected ? "is-on" : ""}`}
            aria-pressed={onlySelected}
            onClick={() => setOnlySelected(!onlySelected)}
          >
            Display only selected
          </button>
        </div>
      </div>

      <div className="BoxList">
        {visibleOptions.length === 0 && (
          <div className="BoxEmpty">No values selected</div>
        )}
        {visibleOptions.map((option) => (
          <label className="BoxItem" key={option.value}>
            <input
              type="checkbox"
              checked={selected.includes(option.value)}
              onChange={() => toggle(option.value)}
            />
            <span className="BoxItemLabel">{option.label}</span>
            <span className="BoxTip">
              <strong>{option.label}</strong>
              {option.description}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
};

export default TimeTravelMetricPicker;
