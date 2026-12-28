import React from "react";

export type FetchProgress = { done: number; total: number };

const FetchProgressBar: React.FC<{ progress: FetchProgress }> = ({
  progress,
}) => {
  const percent =
    progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div
      className="FetchProgress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={progress.total}
      aria-valuenow={progress.done}
    >
      <div className="Bar" style={{ width: `${percent}%` }} />
    </div>
  );
};

export default FetchProgressBar;
