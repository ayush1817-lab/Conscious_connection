import type { Metadata } from "next";
import Link from "next/link";
import { EventForm } from "@/components/public/event-form";
import { CheckCircleIcon } from "@/components/public/icons";
import { Doodle } from "@/components/public/doodles";
import { Illustration } from "@/components/public/illustrations";
import { RichText } from "@/lib/content/rich-text";
import "./host.css";
import { buttonClass } from "@/components/ui/button";
import { EMPTY_EVENT_FORM } from "@/lib/public/event-form";
import { submitEvent } from "./actions";
import { getPageIntro } from "@/lib/public/content";

export const metadata: Metadata = {
  title: "Host an event",
  description: "Share a local walk, a book club or a cuppa with the Conscious Connections community.",
};

export default async function SubmitEventPage() {
  const intro = await getPageIntro("submit_event");
  return (
    <div className="host-flow">
      <header className="host-heading">
        <h1>{intro.heading}</h1>
        {intro.eyebrow && <p>{intro.eyebrow}</p>}
      </header>
      <EventForm
        action={submitEvent}
        initial={EMPTY_EVENT_FORM}
        submitLabel="Submit event"
        pendingLabel="Sending…"
        done={<Submitted />}
        introduction={
          <div className="host-intro">
            <Illustration name="host" className="host-art" />
            {intro.body && <RichText text={intro.body} className="host-copy" />}
            <div className="submit-tips">
              <Illustration name="gathering" className="submit-tips-art" />
              <p className="font-semibold">Small is perfect</p>
              <p className="text-sm text-muted">A coffee, a walk or a book swap is plenty. A clear title, a friendly description and a photo help people say yes.</p>
            </div>
          <div className="submit-steps">
            <Doodle name="sparkle" tone="primary" className="submit-steps-spark" />
            <h2 id="how-heading" className="font-heading text-xl font-semibold">How it works</h2>
            <ol className="mt-4 space-y-4">
              {[
                ["Tell us about it", "Fill in the public details, then the private ones only our team sees."],
                ["We take a look", "Our team reviews every event before it goes on the website."],
                ["It goes live", "We email you when it's approved, with a link to edit or cancel."],
              ].map(([title, text], i) => (
                <li key={title} className="submit-step">
                  <span className="submit-step-num" aria-hidden>{i + 1}</span>
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
            <p className="host-copy">
              Please read our{" "}
              <Link href="/guidelines#events" className="font-medium text-primary underline underline-offset-4">
                guidelines for events
              </Link>{" "}
              before you submit.
            </p>
          </div>
        }
      />
    </div>
  );
}

function Submitted() {
  return (
    <>
      <CheckCircleIcon size={40} className="text-success" />
      <h2 className="mt-3 font-heading text-2xl font-semibold">Event submitted</h2>
      <p className="mt-2 text-lg">
        Thanks! Your event has been submitted and we&apos;ll review it shortly. We&apos;ll email you once it&apos;s approved.
      </p>
      <p className="mt-4 rounded-card bg-private p-4">
        Please check your spam folder if you don&apos;t see our emails. Keep the approval email safe, as it holds your link to edit
        or cancel your event.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className={buttonClass("primary")}>
          Back to home
        </Link>
        <a href="/submit-event" className={buttonClass("secondary")}>
          Submit another event
        </a>
      </div>
    </>
  );
}
