import React from "react";
import { IoClose } from "react-icons/io5";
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
  const toggle = (metric: TimeTravelMetric) => {
    const next = selected.includes(metric)
      ? selected.filter((m) => m !== metric)
      : [...selected, metric];
    onChange(TIME_TRAVEL_METRICS.filter((m) => next.includes(m)));
  };

  const selectedOptions = TIME_TRAVEL_METRIC_OPTIONS.filter((option) =>
    selected.includes(option.value),
  );

  return (
    <div className="TimeTravelBox TimeTravelBox--values">
      <div className="BoxHead">
        <span>Values</span>
        <span className="BoxCount">
          {selected.length} of {TIME_TRAVEL_METRICS.length}
        </span>
      </div>

      <div className="Tray">
        {selectedOptions.length === 0 && (
          <span className="TrayEmpty">None picked</span>
        )}
        {selectedOptions.map((option) => (
          <span className="Tag" key={option.value}>
            <span className="TagLabel">{option.label}</span>
            <button
              type="button"
              aria-label={`Remove ${option.label}`}
              onClick={() => toggle(option.value)}
            >
              <IoClose size={12} />
            </button>
          </span>
        ))}
      </div>

      <div className="BoxList">
        {TIME_TRAVEL_METRIC_OPTIONS.map((option) => (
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
