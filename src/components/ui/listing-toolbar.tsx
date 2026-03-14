"use client";

type FilterOption = {
  label: string;
  value: string;
};

type ToolbarFilter = {
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
};

type Props = {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  filters?: ToolbarFilter[];
  resultLabel?: string;
};

export default function ListingToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search records",
  filters = [],
  resultLabel,
}: Props) {
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-xl border border-slate-900 bg-slate-950/35 p-3 md:flex-row md:items-center">
      <div className="min-w-0 flex-1">
        <input
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-white placeholder:text-slate-500"
        />
      </div>
      {filters.map((filter, index) => (
        <select
          key={index}
          value={filter.value}
          onChange={(e) => filter.onChange(e.target.value)}
          className="min-w-[170px] rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-white"
        >
          {filter.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ))}
      {resultLabel ? <p className="text-sm text-slate-400">{resultLabel}</p> : null}
    </div>
  );
}
