import { COUNTIES } from "@/lib/counties";
import { GENRES, type Genre, type When } from "@/lib/public/events";
import { ClockIcon, PinIcon } from "./icons";

const times = [["all", "All"], ["today", "Today"], ["week", "This week"], ["future", "Future"], ["month", "This month"]] as const;

export function EventFilters({ county, genre, when }: { county: string; genre?: Genre; when: When }) {
  return (
    <form action="/events" method="get" aria-label="Filter events" key={[county, genre, when].join(":")}>
      <div className="discover-filters">
        <h2>Find your people</h2>
        <label>County
          <span><PinIcon size={18} />
            <select id="filter-county" name="county" defaultValue={county}>
              <option value="">All counties</option>
              {COUNTIES.map(c => <option key={c.slug} value={c.slug}>{c.name.replace(/^Co\. /, "")}</option>)}
            </select>
          </span>
        </label>
        <label>Genre
          <span><b aria-hidden>✦</b>
            <select name="genre" defaultValue={genre ?? ""}>
              <option value="">All genres</option>
              {GENRES.map(g => <option key={g}>{g}</option>)}
            </select>
          </span>
        </label>
        <label className="discover-when">When
          <span><ClockIcon size={18} />
            <select name="when" defaultValue={when}>
              {times.map(([value, label]) => <option key={value} value={value}>{value === "all" ? "All upcoming events" : label}</option>)}
            </select>
          </span>
        </label>
        <button type="submit">Show events</button>
      </div>
      <div className="discover-tabs" role="group" aria-label="Browse events by time">
        {times.map(([value, label]) => (
          <button type="submit" name="period" key={value} value={value} aria-pressed={when === value}>{label}</button>
        ))}
      </div>
    </form>
  );
}
