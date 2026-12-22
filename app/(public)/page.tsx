import Link from "next/link";
import { StoryCard } from "@/components/public/story-card";
import { PlayIcon } from "@/components/public/icons";
import { podcastMedia } from "@/lib/content/podcast-media";
import { formatShortDate } from "@/lib/format";
import "./mobile-home.css";
import { GalleryStrip, LatestPodcast, LatestStories, UpcomingEventsList } from "@/components/public/home-blocks";
import { HomeEvents, HomeGallery, HomeHero, HomeHost, HomeIntro, HomePhotos, HomePodcast, HomeRibbon, HomeStories } from "@/components/public/home-view";
import { getHomeData } from "@/lib/public/home";

// P1 Homepage: the admin's sections (Website content > Homepage), the next 3
// events, latest stories, latest podcast and a gallery strip.
export default async function HomePage() {
  const { sections: s, events, places, stories, podcasts, podcast, media, gallery } = await getHomeData();

  return (
    <>
      <HomeHero s={s} />
      <HomeRibbon s={s} />
      <HomeIntro s={s} />
      <HomeEvents s={s}>
        <UpcomingEventsList events={events} places={places} />
      </HomeEvents>
      <HomeHost s={s} />
      <HomePhotos s={s} />
      {stories.length ? (
        <HomeStories s={s}>
          <LatestStories stories={stories} />
          <div className="mobile-stories">
            <ul className="mobile-rail" aria-label="Recent stories and poetry">
              {stories.map((story, i) => (
                <li key={story.id}><StoryCard story={story} tone={i} /></li>
              ))}
            </ul>
            <div className="home-stories-share">
              <p>Got a story or poem?</p>
              <Link href="/stories/share">Share yours</Link>
            </div>
          </div>
        </HomeStories>
      ) : null}
      {podcast && media ? (
        <HomePodcast s={s}>
          <LatestPodcast podcast={podcast} media={media} />
          <ul className="mobile-episodes mobile-rail" aria-label="Latest episodes">
            {podcasts.map(episode => {
              const source = podcastMedia(episode);
              if (!source) return null;
              const href = source.kind === "youtube" ? `https://www.youtube.com/watch?v=${source.videoId}`
                : source.kind === "spotify" ? `https://open.spotify.com/episode/${source.episodeId}`
                : source.url;
              return (
                <li key={episode.id}>
                  <a href={href} aria-label={`Listen to ${episode.title}`}>
                    <span className="episode-label">Podcast</span>
                    <h3>{episode.title}</h3>
                    <span className="episode-source">{source.kind === "link" ? source.host : source.kind}</span>
                    {episode.published_at && <time dateTime={episode.published_at}>{formatShortDate(episode.published_at)}</time>}
                    <span className="episode-play"><PlayIcon size={16} /></span>
                  </a>
                </li>
              );
            })}
          </ul>
        </HomePodcast>
      ) : null}
      {gallery.length ? (
        <HomeGallery s={s}>
          <GalleryStrip gallery={gallery} />
        </HomeGallery>
      ) : null}
    </>
  );
}
