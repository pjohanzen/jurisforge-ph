// Draft for review by counsel

import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, getSupportEmail } from "@/components/legal/LegalShell";
import { Notice } from "@/components/ui/Notice";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "How JurisForge PH collects, uses, stores, and deletes account and study data.",
};

const LAST_UPDATED = "December 24, 2026";

export default function PrivacyPage() {
  const supportEmail = getSupportEmail();

  return (
    <LegalShell
      eyebrow="Legal"
      title="Privacy policy"
      lastUpdated={LAST_UPDATED}
      alternateHref="/terms"
      alternateLabel="Terms of service"
    >
      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          1. Overview and eligibility
        </h2>
        <p>
          This Privacy Policy explains how JurisForge PH collects, processes,
          stores, and deletes personal data when you use our Philippine Bar and
          law school essay study workbench.
        </p>
        <p>
          JurisForge PH is intended for users who are at least 18 years old or
          currently enrolled in a recognized law school program. We do not
          knowingly collect personal information from children.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          2. Data we collect
        </h2>
        <p>
          When you create an account and study on JurisForge PH, we store only
          the data needed to provide your study workbench:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="font-medium text-ink">Account email:</strong>{" "}
            used for authentication, password resets, and essential account
            notices.
          </li>
          <li>
            <strong className="font-medium text-ink">Profile choices:</strong>{" "}
            optional display name, study track (law student or Bar reviewee),
            year level or target Bar year, default grading mode, essay timer,
            daily essay goal, and Codal Cat companion preference.
          </li>
          <li>
            <strong className="font-medium text-ink">
              Essays, drafts, and scores:
            </strong>{" "}
            essays you write, scratchpad notes, fact pattern highlights, ALAC
            scores and examiner feedback, bookmarks, and sprint or Mini Mock Bar
            session records.
          </li>
          <li>
            <strong className="font-medium text-ink">Study packs:</strong>{" "}
            Practice Lab study packs you generate along with doctrine mastery
            and flashcard ratings.
          </li>
          <li>
            <strong className="font-medium text-ink">Usage counts:</strong>{" "}
            daily counts of graded essays, generated practice problems, and
            study packs used to enforce plan limits.
          </li>
          <li>
            <strong className="font-medium text-ink">
              Payment references:
            </strong>{" "}
            PayMongo checkout session IDs, plan pass keys, amounts paid, and
            payment status timestamps when you buy a one-time Pro pass.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          3. Third-party service providers
        </h2>
        <p>
          JurisForge PH relies on three infrastructure providers to operate:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>
            <strong className="font-medium text-ink">
              Google Gemini API:
            </strong>{" "}
            your essay text, selected question prompt, and study pack topic
            inputs are sent to Google&apos;s Gemini API to generate ALAC
            feedback, original practice problems, and study packs. Do not include
            sensitive personal details or confidential client information in
            practice essays.
          </li>
          <li>
            <strong className="font-medium text-ink">Supabase:</strong> stores
            your authentication credentials, profile, essays, study packs,
            sessions, and usage ledger.
          </li>
          <li>
            <strong className="font-medium text-ink">PayMongo:</strong> handles
            payment checkout and card or e-wallet processing for one-time Pro
            passes. JurisForge PH never sees, collects, or stores your card
            numbers, CVV codes, or e-wallet PINs.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          4. Cookies and browser storage
        </h2>
        <p>
          We use cookies strictly for sign-in session authentication. We do not
          use advertising cookies, third-party behavioral trackers, or cross-site
          analytics cookies.
        </p>
        <p>
          Browser storage on your device is used to save your color theme,
          in-progress essay drafts (so your writing is not lost on refresh), and
          local study progress when running in demo mode.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          5. Your rights under the Data Privacy Act of 2012 (RA 10173)
        </h2>
        <p>
          Under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173)
          and its Implementing Rules and Regulations, you have the right to:
        </p>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>Be informed about how your personal data is collected and used</li>
          <li>Access the personal data we hold about you</li>
          <li>Object to processing where applicable</li>
          <li>Rectify inaccurate or outdated profile details</li>
          <li>Request erasure or blocking of your account and study data</li>
          <li>Obtain a copy of your data in an electronic format</li>
          <li>
            Claim damages and file a complaint with the National Privacy
            Commission (NPC) of the Philippines if you believe your data privacy
            rights have been violated
          </li>
        </ul>
        <p>
          You can update your profile choices or delete your account directly
          from{" "}
          <Link
            href="/settings"
            className="font-medium text-accent-primary hover:underline"
          >
            Settings
          </Link>
          . For access, correction, or portability requests, use the contact
          details below. You may also contact the National Privacy Commission
          through{" "}
          <span className="font-mono text-xs text-ink">privacy.gov.ph</span>.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          6. Data retention
        </h2>
        <p>
          We retain your account profile, essays, study packs, sessions, and
          usage counts for as long as your account remains active. When you
          delete your account, those records are deleted immediately from our
          active database.
        </p>
        <p>
          Anonymized payment transaction references (checkout ID, pass type,
          amount, and payment timestamp, with your user identity removed) are
          retained as required for accounting, tax, and audit compliance.
        </p>
      </section>

      <section
        id="delete-account"
        className="scroll-mt-20 space-y-2.5 border-t border-border-default pt-6"
      >
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          7. How to delete your account
        </h2>
        <p>
          You can permanently delete your JurisForge PH account and associated
          study data at any time:
        </p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            Sign in to JurisForge PH and open{" "}
            <Link
              href="/settings"
              className="font-medium text-accent-primary hover:underline"
            >
              Settings
            </Link>
            .
          </li>
          <li>
            Scroll to the <strong className="font-medium text-ink">Account</strong>{" "}
            section and select{" "}
            <strong className="font-medium text-ink">Delete account</strong>.
          </li>
          <li>
            Review the summary of deleted records, type{" "}
            <code className="rounded bg-subtle px-1.5 py-0.5 font-mono text-xs text-ink">
              DELETE
            </code>
            , and confirm.
          </li>
        </ol>
        <p>
          Deleting your account immediately removes your login, email address,
          profile settings, essays, scores, study packs, sprint sessions,
          generated questions, and daily usage ledger. Payment records remain
          only in anonymized form without your email or user identifier. If you
          no longer have access to your account and need assistance deleting it,
          reach out through the support contact below.
        </p>
      </section>

      <section className="space-y-2.5 border-t border-border-default pt-6">
        <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
          8. Contact
        </h2>
        {supportEmail ? (
          <p>
            For privacy questions or Data Privacy Act requests, email{" "}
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
