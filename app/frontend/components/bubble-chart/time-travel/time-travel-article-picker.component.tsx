import React, { useMemo, useState } from "react";
import { List } from "react-window";
import { IoClose } from "react-icons/io5";

const ITEM_HEIGHT = 26;
const LIST_HEIGHT = 168;

interface PickerRowProps {
  titles: string[];
  selected: Set<string>;
  onToggle: (title: string) => void;
}

function PickerRow(props: PickerRowProps): React.ReactElement | null {
  const { titles, selected, onToggle } = props;
  const { index, style } = props as unknown as {
    index: number;
    style: React.CSSProperties;
  };
  const title = titles[index];
  if (!title) return null;

  return (
    <label style={style} className="BoxItem" title={title}>
      <input
        type="checkbox"
        checked={selected.has(title)}
        onChange={() => onToggle(title)}
      />
      <span className="BoxItemLabel">{title}</span>
    </label>
  );
}

export interface TimeTravelArticlePickerProps {
  articleTitles: string[];
  selected: string[];
  onChange: (next: string[]) => void;
}

const TimeTravelArticlePicker: React.FC<TimeTravelArticlePickerProps> = ({
  articleTitles,
  selected,
  onChange,
}) => {
  const [search, setSearch] = useState<string>("");

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return articleTitles;
    return articleTitles.filter((title) => title.toLowerCase().includes(term));
  }, [articleTitles, search]);

  const toggle = (title: string) => {
    if (selectedSet.has(title)) {
      onChange(selected.filter((t) => t !== title));
    } else {
      onChange([...selected, title]);
    }
  };

  const unselectedInList = filtered.filter((title) => !selectedSet.has(title));
  const selectAll = () => onChange([...selected, ...unselectedInList]);

  return (
    <div className="TimeTravelBox">
      <div className="BoxHead">
        <span>Articles</span>
        <span className="BoxCount">
          {selected.length} of {articleTitles.length}
        </span>
        <div className="BoxActions">
          {unselectedInList.length > 0 && (
            <button type="button" className="ResetLink" onClick={selectAll}>
              {search.trim() ? "Select all matching" : "Select all"}
            </button>
          )}
          {selected.length > 0 && (
            <button
              type="button"
              className="ResetLink"
              onClick={() => onChange([])}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="Tray">
        {selected.length === 0 ? (
          <span className="TrayEmpty">None picked</span>
        ) : (
          selected.map((title) => (
            <span className="Tag" key={title} title={title}>
              <span className="TagLabel">{title}</span>
              <button
                type="button"
                aria-label={`Remove ${title}`}
                onClick={() => toggle(title)}
              >
                <IoClose size={12} />
              </button>
            </span>
          ))
        )}
      </div>

      <input
        className="BoxSearch"
        type="text"
        value={search}
        placeholder="Search articles"
        onChange={(e) => setSearch(e.target.value)}
      />
      {filtered.length === 0 ? (
        <div className="BoxEmpty">No matching articles</div>
      ) : (
        <List
          className="BoxList"
          rowComponent={PickerRow}
          rowCount={filtered.length}
          rowHeight={ITEM_HEIGHT}
          rowProps={{
            titles: filtered,
            selected: selectedSet,
            onToggle: toggle,
          }}
          overscanCount={10}
          style={{ maxHeight: LIST_HEIGHT }}
        />
      )}
    </div>
  );
};

export default TimeTravelArticlePicker;
