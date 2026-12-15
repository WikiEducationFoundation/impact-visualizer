import React from "react";
import type {
  TimeTravelMetric,
  TimeTravelRow,
} from "../../../types/time-travel.type";
import type { ScreenPoint } from "../../../utils/time-travel-vega";
import { formatShortDate } from "../../../utils/date-utils";

type StatField =
  | "average_daily_views"
  | "article_size"
  | "lead_section_size"
  | "talk_size";

type OtherField =
  | "other_average_daily_views"
  | "other_article_size"
  | "other_lead_section_size"
  | "other_talk_size";

const STATS: { label: string; field: StatField; otherField: OtherField }[] = [
  {
    label: "Daily visits",
    field: "average_daily_views",
    otherField: "other_average_daily_views",
  },
  { label: "Size", field: "article_size", otherField: "other_article_size" },
  {
    label: "Lead size",
    field: "lead_section_size",
    otherField: "other_lead_section_size",
  },
  { label: "Talk size", field: "talk_size", otherField: "other_talk_size" },
];

const FLIP_BELOW = 260;
const HALF_WIDTH = 108;

export interface TimeTravelTooltipProps {
  row: TimeTravelRow;
  label: string;
  otherLabel: string;
  showChange: boolean;
  position: ScreenPoint;
  visibleMetrics: TimeTravelMetric[];
}

function change(value: number | null, other: number | null) {
  if (value === null || other === null || other <= 0) return null;
  if (value === other) return { modifier: "flat", label: "(0%)" };
  const percent = ((value - other) / other) * 100;
  return {
    modifier: value > other ? "up" : "down",
    label: `(${percent > 0 ? "+" : ""}${percent.toFixed(1)}%)`,
  };
}

const TimeTravelTooltip: React.FC<TimeTravelTooltipProps> = ({
  row,
  label,
  otherLabel,
  showChange,
  position,
  visibleMetrics,
}) => {
  const below = position.y < FLIP_BELOW;
  const left = Math.min(
    Math.max(position.x, HALF_WIDTH),
    window.innerWidth - HALF_WIDTH,
  );

  return (
    <div
      className="TimeTravelTooltip"
      style={{
        left,
        top: position.y,
        transform: below
          ? "translate(-50%, 20px)"
          : "translate(-50%, calc(-100% - 20px))",
      }}
    >
      <div className="Title">{row.article}</div>
      <div className="Subtitle">
        on {label}
        {showChange && ` · change vs ${otherLabel}`}
      </div>

      <div className="Rows">
        {row.exists ? (
          <>
            {STATS.filter(({ field }) => visibleMetrics.includes(field)).map(
              ({ label, field, otherField }) => {
                const value = row[field];
                const delta = showChange
                  ? change(value, row[otherField])
                  : null;
                return (
                  <div className="Row" key={field}>
                    <span className="Label">{label}</span>
                    <span className="Value">
                      {value === null ? "n/a" : value.toLocaleString("en-US")}
                      {delta && (
                        <span className={`Change Change--${delta.modifier}`}>
                          {delta.label}
                        </span>
                      )}
                    </span>
                  </div>
                );
              },
            )}
            {showChange && visibleMetrics.includes("edits_in_period") && (
              <div className="Row">
                <span className="Label">Edits since {otherLabel}</span>
                <span className="Value">
                  {row.edits_in_period === null
                    ? "n/a"
                    : `${row.edits_in_period.toLocaleString("en-US")}${
                        row.edits_in_period_capped ? "+" : ""
                      }`}
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="Row">
              <span className="Label">Status</span>
              <span className="Value">Did not exist on {label}</span>
            </div>
            <div className="Row">
              <span className="Label">Created</span>
              <span className="Value">
                {row.publication_date
                  ? formatShortDate(row.publication_date)
                  : "unknown"}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default TimeTravelTooltip;
