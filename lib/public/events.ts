import "server-only";
import { dublinParts, dublinToUtc, endOfDublinMonth, endOfDublinWeek } from "@/lib/dublin-time";
import { createPublicClient } from "@/lib/supabase/public";
import { isMissingSchema, warnMissingSchema } from "./schema-guard";

// Public event columns only, read from the event_listing view (see the
// recurring events migration). The view runs with the caller's rights, so RLS
// still limits rows to live events whose series hasn't ended; it adds the next
// occurrence of each event. The filters below repeat that rule on purpose.
const LISTING_COLUMNS =
  "id, title, county, start_at, end_at, description, poster_path, capacity, recurrence_rule, recurrence_until, next_start_at, next_end_at, external_registration_url" as const;

export type PublicEvent = {
  id: string;
  title: string;
  county: string;
  // The next occurrence (for a one-off event, simply its date and time).
  start_at: string;
  end_at: string;
  // The first occurrence of the series, which the rule counts from.
  series_start_at: string;
  series_first_end_at: string;
  description: string;
  poster_path: string | null;
  capacity: number | null;
  recurrence_rule: unknown;
  recurrence_until: string | null;
  // When set, people register on this other website instead of with us.
  external_registration_url: string | null;
};

type ListingRow = {
  id: string;
  title: string;
  county: string;
  start_at: string;
  end_at: string;
  description: string;
  poster_path: string | null;
  capacity: number | null;
  recurrence_rule: unknown;
  recurrence_until: string | null;
  next_start_at: string;
  next_end_at: string;
  external_registration_url: string | null;
};

function toPublicEvent(row: ListingRow): PublicEvent {
  return {
    id: row.id,
    title: row.title,
    county: row.county,
    start_at: row.next_start_at,
    end_at: row.next_end_at,
    series_start_at: row.start_at,
    series_first_end_at: row.end_at,
    description: row.description,
    poster_path: row.poster_path,
    capacity: row.capacity,
    recurrence_rule: row.recurrence_rule,
    recurrence_until: row.recurrence_until,
    external_registration_url: row.external_registration_url,
  };
}

// The series fields that lib/events/recurrence.ts works from.
export function seriesOf(event: PublicEvent) {
  return {
    start_at: event.series_start_at,
    end_at: event.series_first_end_at,
    recurrence_rule: event.recurrence_rule,
    recurrence_until: event.recurrence_until,
  };
}

export const PAGE_SIZE = 12;
export const FEW_PLACES = 5; // "X places left" shows only below this (spec section 7)

export type When = "today" | "week" | "future" | "month" | "all";
export const GENRES = ["Coffee", "Walk", "Fun", "Talk", "Party", "Other"] as const;
export type Genre = typeof GENRES[number];

// The public listing has no genre column. Prefer explicit words in the title.
const patterns: [Genre, RegExp][] = [
  ["Walk", /\b(walks?|walking|hikes?|hiking|strolls?|ramble)\b/i],
  ["Coffee", /\b(coffee|caf[eé]|cuppa|brunch|tea)\b/i],
  ["Party", /\b(part(y|ies)|celebration|disco|dance|socials?|night out)\b/i],
  ["Talk", /\b(talks?|discussion|conversation|panel|stories|book club|seminar)\b/i],
  ["Fun", /\b(fun|creative|workshop|crafts?|art|games?|quiz|cinema|music|painting|karaoke)\b/i],
];
export function eventGenre(event: Pick<PublicEvent, "title" | "description">): Genre {
  for (const text of [event.title, event.description]) {
    const match = patterns.find(([, pattern]) => pattern.test(text));
    if (match) return match[0];
  }
  return "Other";
}

export function endOfToday(now: Date) {
  const { year, month, day } = dublinParts(now);
  return dublinToUtc(year, month, day + 1);
}

// Columns that existed before the recurring events update, for the fallback below.
const LEGACY_COLUMNS = "id, title, county, start_at, end_at, description, poster_path, capacity" as const;

type Listing = { query: ReturnType<typeof listingQuery>; start: "next_start_at" | "start_at" };

function listingQuery(legacy: boolean) {
  const client = createPublicClient();
  const now = new Date().toISOString();
  return legacy
    ? client.from("events").select(LEGACY_COLUMNS, { count: "exact" }).eq("status", "live").gt("end_at", now)
    : client.from("event_listing").select(LISTING_COLUMNS, { count: "exact" }).eq("status", "live").gt("next_end_at", now);
}

// Runs a listing query against the event_listing view. If the database hasn't
// had the recurring events update yet, the view is missing: run it again on the
// events table, where every event is one-off.
async function withListing<T extends { error: { code?: string; message?: string } | null }>(run: (l: Listing) => PromiseLike<T>): Promise<T> {
  const result = await run({ query: listingQuery(false), start: "next_start_at" });
  if (!isMissingSchema(result.error)) return result;
  warnMissingSchema("event_listing", result.error);
  return run({ query: listingQuery(true), start: "start_at" });
}

function rows(data: unknown): PublicEvent[] {
  return ((data as Partial<ListingRow>[] | null) ?? []).map(fromAnyRow);
}

// A row from the view, or from the events table before the update.
function fromAnyRow(row: Partial<ListingRow>): PublicEvent {
  return toPublicEvent({
    recurrence_rule: null,
    recurrence_until: null,
    external_registration_url: null,
    ...row,
    next_start_at: row.next_start_at ?? row.start_at!,
    next_end_at: row.next_end_at ?? row.end_at!,
  } as ListingRow);
}

export async function getUpcomingEvents(limit: number): Promise<PublicEvent[]> {
  const { data, error } = await withListing(({ query, start }) => query.order(start).limit(limit));
  if (error) throw error;
  return rows(data);
}

// P2: soonest first, filtered by county name and time window, PAGE_SIZE per page.
// A recurring event is listed once, at its next date.
export async function listEvents({ county, when, page, genre, now = new Date() }: {
  county: string | null; when: When; page: number; genre?: Genre; now?: Date;
}) {
  const from = (page - 1) * PAGE_SIZE;
  const read = (offset: number, size: number) => withListing(({ query, start }) => {
    if (county) query = query.eq("county", county);
    if (when === "today") query = query.lt(start, endOfToday(now).toISOString());
    if (when === "week") query = query.lt(start, endOfDublinWeek(now).toISOString());
    if (when === "future") query = query.gte(start, endOfDublinWeek(now).toISOString());
    if (when === "month") query = query.lt(start, endOfDublinMonth(now).toISOString());
    return query.order(start).order("id").range(offset, offset + size - 1);
  });

  // Apply the inferred genre before pagination so matches on later pages count.
  if (genre) {
    const events: PublicEvent[] = [];
    let total = 0;
    let offset = 0;
    do {
      const { data, count, error } = await read(offset, 100);
      if (error?.code === "PGRST103") break;
      if (error) throw error;
      const batch = rows(data);
      for (const event of batch) {
        if (eventGenre(event) !== genre) continue;
        if (total >= from && events.length < PAGE_SIZE) events.push(event);
        total++;
      }
      offset += batch.length;
      if (!batch.length || offset >= (count ?? offset)) break;
    } while (true);
    return { events, total };
  }
  const { data, count, error } = await read(from, PAGE_SIZE);
  if (error && error.code !== "PGRST103") throw error;
  return { events: rows(data), total: count ?? 0 };
}

export async function getEvent(id: string): Promise<PublicEvent | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await withListing(({ query }) => query.eq("id", id).maybeSingle());
  if (error) throw error;
  return data ? fromAnyRow(data as Partial<ListingRow>) : null;
}

// Other events to suggest on an event page: same county first, then the soonest.
export async function getSimilarEvents(event: PublicEvent, limit = 3): Promise<PublicEvent[]> {
  const [sameCounty, soonest] = await Promise.all([
    withListing(({ query, start }) => query.eq("county", event.county).neq("id", event.id).order(start).limit(limit)),
    withListing(({ query, start }) => query.neq("id", event.id).order(start).limit(limit * 2)),
  ]);
  const seen = new Set<string>();
  return [...rows(sameCounty.data), ...rows(soonest.data)]
    .filter((e) => !seen.has(e.id) && seen.add(e.id))
    .slice(0, limit);
}

// Places left on given dates of one event (missing from the map = no limit).
export async function getOccurrencePlacesLeft(id: string, starts: string[]): Promise<Map<string, number>> {
  if (!starts.length) return new Map();
  const { data, error } = await createPublicClient().rpc("occurrence_places_left", { p_event_id: id, p_starts: starts });
  if (isMissingSchema(error)) {
    warnMissingSchema("occurrence_places_left", error);
    return new Map();
  }
  if (error) throw error;
  return new Map((data ?? []).map((row) => [new Date(row.occurrence_start).toISOString(), row.places_left]));
}

// Places left on each event's next date, for events with a capacity (missing = no limit).
export async function getPlacesLeft(ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  const { data, error } = await createPublicClient().rpc("event_places_left", { event_ids: ids });
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.event_id, row.places_left]));
}

// The badge an event card shows, if any.
export function placesBadge(placesLeft: number | undefined) {
  if (placesLeft === undefined) return undefined;
  if (placesLeft === 0) return { label: "Event full", full: true };
  if (placesLeft < FEW_PLACES) return { label: placesLeft === 1 ? "1 place left" : "Few places left", full: false };
  return undefined;
}
