import { EpisodeAction } from "./episode-action";
import type { Metadata } from "next";
import { PageIntro } from "@/components/public/section-heading";
import { PodcastPlayer } from "@/components/public/podcast-player";
import { podcastMedia, SOURCE_LABELS } from "@/lib/content/podcast-media";
import { formatDate } from "@/lib/format";
import { getPageIntro, getPodcasts } from "@/lib/public/content";

export const metadata: Metadata = {
  title: "Podcasts",
  description: "Conversations about community, identity and life across the island of Ireland.",
};

export default async function PodcastsPage() {
  const intro = await getPageIntro("podcasts");
  const podcasts = (await getPodcasts())
    .map((p) => ({ ...p, media: podcastMedia(p) }))
    .filter((p): p is typeof p & { media: NonNullable<typeof p.media> } => p.media !== null);

  return (
    <div className="podcast-library">
      <PageIntro title={intro.heading} intro={intro.body} eyebrow={intro.eyebrow} illustration="podcast" />
      {podcasts.length ? (
        <ul className="podcast-grid">
          {podcasts.map((p) => (
            <li key={p.id} className="podcast-tile">
              <span className="podcast-band">Podcast</span>
              <h2>{p.title}</h2>
              <p className="podcast-meta">
                {p.media.kind === "link" ? p.media.host : SOURCE_LABELS[p.media.kind]}
                {p.published_at && <time dateTime={p.published_at}>{formatDate(p.published_at)}</time>}
              </p>
              <EpisodeAction title={p.title} href={p.media.kind === "link" ? p.media.url : undefined}>
                {p.media.kind !== "link" && <PodcastPlayer media={p.media} title={p.title} />}
                {p.description && <p className="mt-3 text-muted">{p.description}</p>}
              </EpisodeAction>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-card border border-border bg-surface p-6 text-muted">No episodes yet. Check back soon.</p>
      )}
    </div>
  );
}
