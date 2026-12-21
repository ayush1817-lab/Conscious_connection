"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useUnsavedChanges } from "@/components/content/use-unsaved-changes";
import { COUNTY_NAMES } from "@/lib/counties";
import { LIMITS, type EventFormValues } from "@/lib/public/event-form";
import type { FieldErrors } from "@/lib/public/validate";
import { ConsentField, FormAlert, Honeypot, InputField, SelectField, TextAreaField } from "./forms/fields";
import { useFocusFirstError } from "./forms/use-focus-first-error";
import { EyeIcon, LockIcon } from "./icons";
import { PosterUpload } from "./poster-upload";

export type EventFormState = {
  error?: string;
  notice?: string;
  fieldErrors?: FieldErrors;
  values?: EventFormValues;
  consent?: boolean;
  // Set when the form was sent successfully: the form is replaced by `done`.
  done?: boolean;
};

// The host event form: H1 (submit), and H3 when a host fixes or edits their event.
// Public details and private details are visibly separate (spec section 8).
export function EventForm({
  action,
  initial,
  submitLabel,
  pendingLabel,
  withConsent = true,
  locked = [],
  lockedNote,
  footnote,
  done,
  introduction,
}: {
  action: (prev: EventFormState, formData: FormData) => Promise<EventFormState>;
  initial: EventFormValues;
  submitLabel: string;
  pendingLabel: string;
  withConsent?: boolean;
  // Fields that can't be changed (shown read-only with a lock icon).
  locked?: (keyof EventFormValues)[];
  lockedNote?: ReactNode;
  footnote?: ReactNode;
  // Shown instead of the form after a successful submit.
  done?: ReactNode;
  introduction?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [dirty, setDirty] = useState(false);
  // Keep the same inputs mounted across steps, including the uploaded poster.
  // The host edit page does not supply an introduction and remains a single form.
  const guided = Boolean(introduction);
  const [step, setStep] = useState<"intro" | "details" | "extras" | "private">("intro");
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    if (!guided) return;
    const query = window.matchMedia("(max-width: 900px)");
    const sync = () => setMobile(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [guided]);

  const screen = !mobile && step === "extras" ? "details" : step;
  const [lastReply, setLastReply] = useState(state);
  if (guided && state !== lastReply) {
    setLastReply(state);
    const errors = state.fieldErrors ?? {};
    if (["title", "county", "date", "start_time", "end_time", "description"].some(key => errors[key])) {
      setStep("details");
    } else if (["repeats", "repeat_until", "capacity", "external_registration_url", "poster_path"].some(key => errors[key])) {
      setStep(mobile ? "extras" : "details");
    }
  }

  function go(next: typeof step) {
    if (pending) return;
    setStep(next);
    requestAnimationFrame(() => {
      const target = formRef.current;
      target?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }

  function advance() {
    const form = formRef.current;
    if (!form || form.querySelector('input[type="file"]:disabled')) return;
    for (const field of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input,select,textarea")) {
      if (field.getClientRects().length && !field.reportValidity()) return;
    }
    go(screen === "details" && mobile ? "extras" : "private");
  }

  useFocusFirstError(formRef, state);
  useUnsavedChanges(dirty && !pending && !state.done);

  const v = state.values ?? initial;
  const e = state.fieldErrors ?? {};
  const isLocked = (key: keyof EventFormValues) => locked.includes(key);
  const lockHint = (key: keyof EventFormValues) =>
    isLocked(key) ? (
      <span className="inline-flex items-center gap-1">
        <LockIcon size={14} /> Can&apos;t be changed
      </span>
    ) : undefined;
  // React keeps uncontrolled inputs' values; a new key after each server reply
  // refills the form with what the server sent back.
  const formKey = JSON.stringify(state.values ?? null);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" });

  if (state.done && done) return <DoneMessage>{done}</DoneMessage>;

  return (
    <form
      ref={formRef}
      key={formKey}
      tabIndex={guided ? -1 : undefined}
      aria-label={guided ? ({ intro: "How it works", details: "Event details", extras: "Event extras", private: "Private details" })[screen] : undefined}
      onSubmit={event => {
        if (guided && screen !== "private") {
          event.preventDefault();
          if (screen === "intro") go("details");
          else advance();
        }
      }}
      action={formAction}
      noValidate
      onChange={() => setDirty(true)}
      className="event-form relative space-y-8"
    >
      {guided && screen === "intro" && (
        <>
          {introduction}
          <div className="host-actions">
            <button type="button" className="host-next" onClick={() => go("details")}>Host an event</button>
          </div>
        </>
      )}
      {state.error ? <FormAlert>{state.error}</FormAlert> : null}
      {state.notice ? (
        <div role="status" className="rounded-control border border-border bg-surface p-4 font-medium">
          {state.notice}
        </div>
      ) : null}

      <fieldset hidden={guided && (screen === "intro" || screen === "private")} className="space-y-5 rounded-card border border-border bg-surface p-5 md:p-6">
        <legend className="flex items-center gap-2 px-1 font-heading text-xl font-semibold">
          <EyeIcon className="text-accent" />
          {guided && screen === "extras" ? "Event extras" : "1. Event details"}
        </legend>
        <p className="-mt-2 text-muted">Visible to everyone on the website.</p>

        {lockedNote && locked.length ? (
          <p className="flex items-start gap-2 rounded-control bg-band p-3">
            <LockIcon className="mt-0.5 shrink-0" />
            <span>{lockedNote}</span>
          </p>
        ) : null}

        <div className="event-form-columns">
          <div className="event-form-col">
            <p className="event-form-col-title">When and where</p>
            <div className="contents" hidden={guided && screen === "extras"}>
              <InputField id="title" label="Event title" required maxLength={LIMITS.title} placeholder="e.g. Coffee meetup, hill walk, book club" defaultValue={v.title} error={e.title} />
              <div className="grid gap-5 sm:grid-cols-2">
                <SelectField id="county" label="County" required defaultValue={v.county} error={e.county} disabled={isLocked("county")} hint={lockHint("county")}>
                  <option value="">Select a county</option>
                  {COUNTY_NAMES.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </SelectField>
                <InputField id="date" label="Date" type="date" required min={today} defaultValue={v.date} error={e.date} readOnly={isLocked("date")} hint={lockHint("date")} />
                <InputField id="start_time" label="Start time" type="time" required defaultValue={v.start_time} error={e.start_time} readOnly={isLocked("start_time")} hint={lockHint("start_time")} />
                <InputField id="end_time" label="End time" type="time" required defaultValue={v.end_time} error={e.end_time} readOnly={isLocked("end_time")} hint={lockHint("end_time")} />
            </div>
            {/* A disabled select isn't sent with the form, so send the locked county separately. */}
            {isLocked("county") ? <input type="hidden" name="county" value={v.county} /> : null}
            </div>
            <div className="contents" hidden={guided && mobile && screen === "details"}>
              <RepeatFields values={v} errors={e} locked={isLocked("repeats")} lockHint={lockHint("repeats")} min={v.date || today} />
              <InputField
                id="capacity"
                label="How many people can come?"
                type="number"
                inputMode="numeric"
                min={1}
                max={LIMITS.capacityMax}
                hint="Leave empty if there's no limit."
                defaultValue={v.capacity}
                error={e.capacity}
              />
            </div>
          </div>
          <div className="event-form-col">
            <p className="event-form-col-title">What to expect</p>
            <div className="contents" hidden={guided && screen === "extras"}>
              <TextAreaField
                id="description"
                label="Description"
                required
                rows={6}
                maxLength={LIMITS.description}
                hint={`Tell people what to expect, what to bring and anything about access. Up to ${LIMITS.description} characters.`}
                placeholder="A relaxed walk at an easy pace, followed by tea…"
                defaultValue={v.description}
                error={e.description}
              />
            </div>
            <div className="contents" hidden={guided && mobile && screen === "details"}>
              <InputField
                id="external_registration_url"
                label="Registration link"
                type="url"
                inputMode="url"
                maxLength={LIMITS.url}
                placeholder="https://www.eventbrite.ie/…"
                hint="Only if people must sign up on another website, like Eventbrite. We'll show a “Register here” button that opens it, instead of our own form."
                defaultValue={v.external_registration_url}
                error={e.external_registration_url}
              />
              <PosterUpload defaultPath={v.poster_path} error={e.poster_path} onChange={() => setDirty(true)} />
            </div>
          </div>
        </div>
      </fieldset>

      <fieldset hidden={guided && screen !== "private"} className="space-y-5 rounded-card border-2 border-private-border bg-private p-5 md:p-6">
        <legend className="flex items-center gap-2 rounded-control bg-private px-1 font-heading text-xl font-semibold">
          <LockIcon className="text-primary" />
          {guided && mobile ? "Private details" : "2. Private details"}
        </legend>
        <p className="-mt-2">
          <strong>Only visible to our team.</strong> These are never shown on the website.
        </p>
        <div className="event-form-columns">
          <div className="event-form-col">
            <TextAreaField
              id="exact_address"
              label="Exact address"
              required
              rows={2}
              maxLength={LIMITS.address}
              hint={isLocked("exact_address") ? lockHint("exact_address") : "Never shown publicly. We email it only to people who register."}
              defaultValue={v.exact_address}
              error={e.exact_address}
              readOnly={isLocked("exact_address")}
            />
            <TextAreaField
              id="about_group"
              label="About you or your group"
              required
              rows={4}
              maxLength={LIMITS.about}
              hint={`Helps our team get to know who's hosting. Up to ${LIMITS.about} characters.`}
              defaultValue={v.about_group}
              error={e.about_group}
            />
          </div>
          <div className="event-form-col">
            <InputField id="host_name" label="Your name" required maxLength={LIMITS.name} autoComplete="name" defaultValue={v.host_name} error={e.host_name} />
            <InputField id="host_email" label="Your email" type="email" required maxLength={254} autoComplete="email" inputMode="email" defaultValue={v.host_email} error={e.host_email} />
            <InputField id="host_phone" label="Your phone" type="tel" required maxLength={30} autoComplete="tel" defaultValue={v.host_phone} error={e.host_phone} />
          </div>
        </div>
      </fieldset>

      {withConsent ? (
        <div hidden={guided && screen !== "private"} className="space-y-3">
          <p className="text-muted">
            We use these details only to review and run your event. Private details are deleted 7 days after the event.{" "}
            <Link href="/privacy" className="font-medium text-primary underline underline-offset-4">
              Privacy
            </Link>
          </p>
          <ConsentField id="consent" defaultChecked={state.consent} error={e.consent}>
            I agree to Conscious Connections storing these details to review and run my event.
          </ConsentField>
        </div>
      ) : null}

      <Honeypot />
      {footnote ? <p className="text-muted">{footnote}</p> : null}
      <div className={guided ? "host-actions" : "contents"} hidden={guided && screen === "intro"}>
        {guided && (
          <>
            <button type="button" disabled={pending} className="host-back" onClick={() => go("intro")}>Intro</button>
            <button type="button" className="host-step" aria-label="Event details" aria-current={screen === "details" ? "step" : undefined} disabled={pending} onClick={() => go("details")}>1</button>
            {mobile && (
              <button type="button" className="host-step" aria-label="Event extras" aria-current={screen === "extras" ? "step" : undefined} disabled={pending} onClick={() => screen === "details" ? advance() : go("extras")}>2</button>
            )}
          </>
        )}
        {guided && screen !== "private" ? (
          <button type="button" className="host-next" onClick={advance}>Next</button>
        ) : (
          <button
            type="submit"
            disabled={pending}
            aria-busy={pending || undefined}
            className="inline-flex min-h-tap w-full items-center justify-center gap-2 rounded-control bg-primary px-6 font-medium text-on-primary hover:bg-primary-hover disabled:cursor-wait disabled:opacity-60 sm:w-auto"
          >
            {pending ? (
              <>
                <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-on-primary border-t-transparent" />
                {pendingLabel}
              </>
            ) : (
              submitLabel
            )}
          </button>
        )}
      </div>
    </form>
  );
}

// "Does it repeat?" and, for a weekly event, an optional last date.
function RepeatFields({
  values,
  errors,
  locked,
  lockHint,
  min,
}: {
  values: EventFormValues;
  errors: FieldErrors;
  locked: boolean;
  lockHint?: ReactNode;
  min: string;
}) {
  const [repeats, setRepeats] = useState(values.repeats || "none");
  return (
    <div className="repeat-fields grid gap-5 sm:grid-cols-2">
      <SelectField
        id="repeats"
        label="Does it repeat?"
        value={repeats}
        onChange={(event) => setRepeats(event.target.value)}
        disabled={locked}
        hint={lockHint ?? "A weekly event repeats on the same day and time as the date above."}
        error={errors.repeats}
      >
        <option value="none">No, it happens once</option>
        <option value="weekly">Yes, every week</option>
      </SelectField>
      {locked ? <input type="hidden" name="repeats" value={repeats} /> : null}
      {repeats === "weekly" ? (
        <InputField
          id="repeat_until"
          label="Last date (optional)"
          type="date"
          min={min}
          hint={locked ? lockHint : "Leave empty if it keeps going."}
          defaultValue={values.repeat_until}
          readOnly={locked}
          error={errors.repeat_until}
        />
      ) : null}
    </div>
  );
}

// Takes the form's place after it was sent, and is focused so screen readers read it.
function DoneMessage({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "start" });
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div ref={ref} tabIndex={-1} role="status" className="rounded-card border-2 border-success bg-surface p-6 focus:outline-none md:p-8">
      {children}
    </div>
  );
}
