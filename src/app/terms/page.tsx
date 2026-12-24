// Draft for review by counsel

import type { Metadata } from "next";
import Link from "next/link";
import { PLAN_LIMITS } from "@/lib/billing/plans";
import { LegalShell, getSupportEmail } from "@/components/legal/LegalShell";
import { Notice } from "@/components/ui/Notice";

export const metadata: Metadata = {
  title: "Terms of service",
  description:
    "Terms governing the use of JurisForge PH, educational disclaimers, and fair-use limits.",
};

const LAST_UPDATED = "December 24, 2026";

export default function TermsPage() {
  const supportEmail = getSupportEmail();

  return (
    <LegalShell
      eyebrow="Legal"
      title="Terms of service"
      lastUpdated={LAST_UPDATED}
      alternateHref="/privacy"
      alternateLabel="Privacy policy"
    >
      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          1. Independent educational simulator
        </h2>
        <p>
          JurisForge PH is an independent educational study simulator for
          Philippine law students and Bar reviewees. JurisForge PH is not
          affiliated with, endorsed by, sponsored by, or connected in any way
          with the Supreme Court of the Philippines, the Office of the Bar
          Chairperson, or the University of Santo Tomas (UST).
        </p>
        <p>
          Official past Supreme Court Bar examination questions included in the
          corpus are public-record questions attributed to their examination
          year and official Supreme Court source document. Original practice
          problems and AI-generated drills are clearly labelled and are never
          presented as official Supreme Court or QuAMTO material.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          2. AI feedback is not legal advice or an official grade
        </h2>
        <p>
          Automated ALAC scores, examiner notes, study answers, and generated
          practice materials are produced with artificial intelligence to help
          you practice issue spotting and legal writing. AI output can be wrong,
          incomplete, or out of date with recent statutes and jurisprudence.
        </p>
        <p>
          Nothing on JurisForge PH is legal advice, creates a lawyer-client
          relationship, or represents an official Supreme Court Bar Examination
          grade or answer. Always verify doctrines, codal provisions, and case
          citations against primary Philippine legal sources.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          3. Eligibility and accounts
        </h2>
        <p>
          You must be at least 18 years old or enrolled in a law school program
          to create an account. You are responsible for keeping your sign-in
          credentials secure and for activity conducted under your account.
        </p>
        <p>
          You may delete your account at any time by following the instructions
          in our{" "}
          <Link
            href="/privacy#delete-account"
            className="font-medium text-accent-primary hover:underline"
          >
            Privacy policy
          </Link>
          .
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          4. Fair-use limits and acceptable use
        </h2>
        <p>
          To keep grading reliable for all students, daily usage is governed by
          fair-use limits that reset at midnight Philippine time (Asia/Manila):
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="font-medium text-ink">Free tier:</strong> up to{" "}
            {PLAN_LIMITS.free.daily.grade} graded essays,{" "}
            {PLAN_LIMITS.free.daily.question} generated practice problems, and{" "}
            {PLAN_LIMITS.free.daily.study_pack} Practice Lab study pack per day.
          </li>
          <li>
            <strong className="font-medium text-ink">Pro tier:</strong> up to{" "}
            {PLAN_LIMITS.pro.daily.grade} graded essays,{" "}
            {PLAN_LIMITS.pro.daily.question} generated practice problems, and{" "}
            {PLAN_LIMITS.pro.daily.study_pack} Practice Lab study packs per day.
          </li>
        </ul>
        <p>
          Per-minute burst limits also apply to protect the grading service. You
          agree not to share accounts, run automated scrapers or bots against
          our APIs, attempt to bypass usage quotas, or submit unlawful content.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          5. One-time Pro passes
        </h2>
        <p>
          Where billing is enabled, Pro access is sold as a one-time time-limited
          pass processed through PayMongo. Passes do not renew automatically.
          When a pass expires, your account returns to the Free daily limits and
          your saved essays and study packs remain accessible.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          6. Your content and service availability
        </h2>
        <p>
          You retain ownership of the essays and study notes you write. You
          grant JurisForge PH a limited license to store your text and transmit
          it to our grading provider solely to provide feedback and display your
          study history to you.
        </p>
        <p>
          The service is provided on an &ldquo;as is&rdquo; and &ldquo;as
          available&rdquo; basis. While we work to keep JurisForge PH dependable
          during Bar review season, we cannot guarantee uninterrupted
          availability or error-free grading.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-border-default pt-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          7. Contact
        </h2>
        {supportEmail ? (
          <p>
            Questions about these terms can be sent to{" "}
            <a
              href={`mailto:${supportEmail}`}
              className="font-medium text-accent-primary hover:underline"
            >
              {supportEmail}
            </a>
            .
          </p>
        ) : (
          <Notice tone="caution" title="Contact not configured">
            A support email address has not been configured for this deployment
            yet. Set{" "}
            <code className="font-mono text-xs">NEXT_PUBLIC_SUPPORT_EMAIL</code>{" "}
            before publishing.
          </Notice>
        )}
      </section>
    </LegalShell>
  );
}
