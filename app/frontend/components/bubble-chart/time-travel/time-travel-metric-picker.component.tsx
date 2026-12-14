import React, { RefObject, useState } from "react";
import { FaChevronDown, FaChevronUp } from "react-icons/fa6";
import useOutsideClick from "../../../hooks/useOutsideClick";
import {
  TIME_TRAVEL_METRIC_OPTIONS,
  TIME_TRAVEL_METRICS,
} from "../../../utils/time-travel-vega";
import type { TimeTravelMetric } from "../../../types/time-travel.type";

export interface TimeTravelMetricPickerProps {
  selected: TimeTravelMetric[];
  fetched: TimeTravelMetric[];
  onChange: (next: TimeTravelMetric[]) => void;
}

const TimeTravelMetricPicker: React.FC<TimeTravelMetricPickerProps> = ({
  selected,
  fetched,
  onChange,
}) => {
  const [open, setOpen] = useState<boolean>(false);
  const containerRef = useOutsideClick(() => setOpen(false));

  const toggle = (metric: TimeTravelMetric) => {
    const next = selected.includes(metric)
      ? selected.filter((m) => m !== metric)
      : [...selected, metric];
    onChange(TIME_TRAVEL_METRICS.filter((m) => next.includes(m)));
  };

  return (
    <div
      className="TimeTravelPicker"
      ref={containerRef as RefObject<HTMLDivElement>}
    >
      <button
        type="button"
        className="PickerTrigger"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>
          Values ({selected.length + 1} of {TIME_TRAVEL_METRICS.length + 1})
        </span>
        {open ? <FaChevronUp size={12} /> : <FaChevronDown size={12} />}
      </button>

      {open && (
        <div className="PickerPopover">
          <div className="PickerOptions">
            <label className="PickerItem PickerItem--disabled">
              <input type="checkbox" checked disabled />
              <span className="PickerItemLabel">Article size</span>
              <span className="PickerItemTag">always included</span>
            </label>
            {TIME_TRAVEL_METRIC_OPTIONS.map((option) => (
              <label className="PickerItem" key={option.value}>
                <input
                  type="checkbox"
                  checked={selected.includes(option.value)}
                  onChange={() => toggle(option.value)}
                />
                <span className="PickerItemLabel">{option.label}</span>
                {fetched.includes(option.value) && (
                  <span className="PickerItemTag">fetched</span>
                )}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default TimeTravelMetricPicker;
