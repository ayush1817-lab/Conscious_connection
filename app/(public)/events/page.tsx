import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EventFilters } from "@/components/public/event-filters";
import { EventPoster } from "@/components/public/event-poster";
import { ArrowLeftIcon, ArrowRightIcon, CalendarIcon, ClockIcon, PinIcon, RepeatIcon } from "@/components/public/icons";
import { PageIntro } from "@/components/public/section-heading";
import { countyBySlug } from "@/lib/counties";
import { endOfDublinWeek } from "@/lib/dublin-time";
import { describeRecurrence } from "@/lib/events/recurrence";
import { endOfToday, eventGenre, GENRES, getPlacesLeft, listEvents, PAGE_SIZE, placesBadge, seriesOf, type PublicEvent, type When } from "@/lib/public/events";
import { getPageIntro } from "@/lib/public/content";
import "./discovery.css";

export const metadata: Metadata = {
  title: "Events",
  description: "Discover local events for LGBTQ+ women and non-binary people across the island of Ireland.",
};

const dateOptions = { timeZone: "Europe/Dublin", year: "numeric", month: "long", day: "numeric" } as const;
const dateFormat = new Intl.DateTimeFormat("en-GB", dateOptions);
const longDate = new Intl.DateTimeFormat("en-GB", { ...dateOptions, weekday: "long" });
const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Dublin", hour: "numeric", minute: "2-digit", hour12: true });
const taglines = {
  Coffee: "A little time together",
  Walk: "Fresh air, good company",
  Fun: "Make something together",
  Talk: "Stories and conversation",
  Party: "Celebrate together",
  Other: "Conscious Connections",
};

type Props = { searchParams: Promise<{ county?: string; genre?: string; when?: string; period?: string; page?: string }> };

export default async function EventsPage({ searchParams }: Props) {
  const params = await searchParams;
  const county = countyBySlug(params.county);
  const genre = GENRES.find(g => g.toLowerCase() === String(params.genre).toLowerCase());
  const time = params.period ?? params.when;
  const when: When = time === "today" || time === "future" || time === "week" || time === "month" ? time : "all";
  const page = Number.isSafeInteger(Number(params.page)) && Number(params.page) > 0 ? Number(params.page) : 1;
  const pageHref = (n: number) => {
    const q = new URLSearchParams();
    if (county) q.set("county", county.slug);
    if (genre) q.set("genre", genre);
    if (when !== "all") q.set("when", when);
    if (n > 1) q.set("page", String(n));
    return q.size ? `/events?${q}` : "/events";
  };
  if (params.period) redirect(pageHref(1));

  const now = new Date();
  const [{ events, total }, intro] = await Promise.all([
    listEvents({ county: county?.name ?? null, genre, when, page, now }),
    getPageIntro("events"),
  ]);
  if (page > 1 && !events.length) redirect(pageHref(1));
  const places = await getPlacesLeft(events.filter(e => e.capacity && !e.external_registration_url).map(e => e.id));
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const tomorrow = endOfToday(now);
  const monday = endOfDublinWeek(now);
  const period = (event: PublicEvent) => {
    const start = new Date(event.start_at);
    return start < tomorrow ? "Today" : start < monday ? "This week" : "Future";
  };
  const groups = new Map<string, PublicEvent[]>(["Today", ...GENRES].map(key => [key, []]));
  for (const event of events) {
    const key = period(event) === "Today" ? "Today" : eventGenre(event);
    groups.get(key)!.push(event);
  }

  return (
    <div className="discover">
      <PageIntro title={intro.heading} eyebrow={intro.eyebrow} illustration="map" />
      {intro.body && <p className="sr-only">{intro.body}</p>}
      <EventFilters county={county?.slug ?? ""} genre={genre} when={when} />
      <div className="discover-info">
        <p aria-live="polite">{total} {total === 1 ? "event" : "events"} found{county && ` in ${county.name}`}</p>
        {when === "future" && <span>From next Monday</span>}
        {(county || genre || when !== "all") && <Link href="/events">Clear filters</Link>}
      </div>
      {!events.length && (
        <div className="discover-empty">
          <p>{county || genre || when !== "all" ? "No events match these filters." : "No events yet."}{" "}
            <Link href="/submit-event">{county || genre || when !== "all" ? "Host an event" : "Want to host the first one?"}</Link>
          </p>
        </div>
      )}
      {Array.from(groups, ([heading, items]) => {
        if (!items.length) return null;
        return (
          <section key={heading} className="discover-group">
            <h2>{heading}</h2>
            {heading === "Today" && <p>Find something happening today</p>}
            <ul>
              {items.map(event => {
                const badge = placesBadge(places.get(event.id));
                const repeats = describeRecurrence(seriesOf(event));
                const category = eventGenre(event);
                const start = new Date(event.start_at);
                const time = timeFormat.format(start);
                const countyName = event.county.replace(/^Co\. /, "");
                return (
                  <li key={event.id} data-genre={category}>
                    <Link className="listing-card" href={`/events/${event.id}`}>
                      <div className="listing-art">
                        {event.poster_path && <EventPoster event={event} sizes="(max-width: 800px) 100vw, 33vw" />}
                      </div>
                      <h3>{event.title}</h3>
                      <span className="listing-sub">{taglines[category]}</span>
                      <div className="listing-date">
                        <CalendarIcon size={16} />
                        <time dateTime={event.start_at}>
                          <span>{dateFormat.format(start)} · {time}</span>
                          <span>{longDate.format(start)}</span>
                        </time>
                      </div>
                      <div className="listing-time"><ClockIcon size={16} />{time}</div>
                      <div className="listing-description">{event.description}</div>
                      <div className="listing-place"><PinIcon size={16} />{countyName}</div>
                      <div className="listing-tag"><span>{period(event)} · </span>{category} · {countyName}</div>
                      <span className="listing-action">View event <ArrowRightIcon size={15} /></span>
                      {(badge || repeats) && (
                        <div className="listing-status">
                          {repeats && <span><RepeatIcon size={14} />{repeats}</span>}
                          {badge && <span>{repeats && badge.full ? "Next date full" : badge.label}</span>}
                        </div>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {items.length > 3 && (
              <details><summary><span>View more</span><span>Show fewer</span> <ArrowRightIcon size={16} /></summary></details>
            )}
          </section>
        );
      })}
      {pages > 1 ? (
        <nav aria-label="Pages" className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-control border border-border bg-surface">
              <ArrowLeftIcon size={18} />
              <span className="sr-only">Previous page</span>
            </Link>
          ) : null}
          {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={pageHref(n)}
              aria-current={n === page ? "page" : undefined}
              className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-control border border-border bg-surface font-medium aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-on-primary"
            >
              <span className="sr-only">Page </span>
              {n}
            </Link>
          ))}
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="inline-flex min-h-tap min-w-tap items-center justify-center rounded-control border border-border bg-surface">
              <ArrowRightIcon size={18} />
              <span className="sr-only">Next page</span>
            </Link>
          ) : null}
        </nav>
      ) : null}
      <aside className="discover-guide">
        <strong>Hosting or coming along?</strong>
        <p>Please read our <Link href="/guidelines#events">community guidelines for events</Link>.</p>
      </aside>
    </div>
  );
}
