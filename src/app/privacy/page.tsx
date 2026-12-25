// Draft for review by counsel before launch. Keep it in step with what the app actually stores and sends.
import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, SupportContact } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What JurisForge PH collects, who processes it, and how to delete it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="December 24, 2026"
      intro="What we collect, why, who else handles it, and how to get it deleted."
    >
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>
            <strong>Account.</strong> Your email address, and your name if you give one or sign in
            with Google. Your password is stored only as a one-way hash by our sign-in provider. We
            never see it.
          </li>
          <li>
            <strong>Study profile.</strong> Law student or Bar reviewee, year level or Bar year, and
            your study preferences.
          </li>
          <li>
            <strong>Your work.</strong> Essays, scratchpad notes, highlights, scores and feedback,
            timed sessions, study packs, and practice problems generated for you.
          </li>
          <li>
            <strong>Usage counts.</strong> How many AI features you used each day, to apply daily
            limits.
          </li>
          <li>
            <strong>Payments.</strong> The pass you bought, the amount, the date, and PayMongo&rsquo;s
            reference number. We never receive your card or e-wallet details.
          </li>
        </ul>
        <p>
          We use this only to run the service: to save and grade your work, show your progress, apply
          limits, and turn on what you paid for. We do not sell it, and there are no ads or
          third-party trackers.
        </p>
      </section>

      <section>
        <h2>Who processes it for us</h2>
        <ul>
          <li>
            <strong>Supabase</strong> stores accounts and study records and handles sign-in.
          </li>
          <li>
            <strong>Google (Gemini API)</strong> receives the question and the essay or topic you
            submit, in order to grade it or write practice material. We do not send your name or
            email. Please do not put personal details about real people in your essays.
          </li>
          <li>
            <strong>PayMongo</strong> processes payments and receives your email for the receipt.
          </li>
          <li>
            <strong>Our hosting provider</strong> handles web traffic and keeps short-lived technical
            logs. We do not write essay text to those logs.
          </li>
        </ul>
        <p>These providers may process data on servers outside the Philippines.</p>
      </section>

      <section>
        <h2>Cookies and storage on your device</h2>
        <p>
          The only cookies we set keep you signed in. Your browser also stores unfinished drafts, a
          copy of your study records, and display settings, so a refresh or lost connection does not
          lose your writing. Signing out clears your cached account history from this browser.
          Unfinished drafts stay on this device until you clear them or finish the essay. In demo
          mode your work exists only there, and nothing you write is saved to an account.
        </p>
      </section>

      <section>
        <h2>How long we keep it</h2>
        <p>
          Until you delete it. You can delete a single essay or study pack at any time. Deleting your
          account removes everything linked to it, except payment records, which we keep for
          accounting with your identity removed. Provider backups are overwritten on their normal
          schedule.
        </p>
      </section>

      <section id="delete-account">
        <h2>Deleting your account</h2>
        <ul>
          <li>
            Sign in, open <Link href="/settings">Settings</Link>, choose <strong>Delete account</strong>,
            and type DELETE to confirm. It takes effect right away and cannot be undone.
          </li>
          <li>
            If you cannot sign in, write to <SupportContact /> from the email address on the account
            and ask us to delete it.
          </li>
        </ul>
      </section>

      <section>
        <h2>Your rights</h2>
        <p>
          Under the Data Privacy Act of 2012 (Republic Act No. 10173) you may ask what data we hold
          about you, get a copy, correct it, object to how it is used, or have it erased. Write to{" "}
          <SupportContact />. If you are not satisfied with our answer, you may file a complaint with
          the National Privacy Commission at{" "}
          <a href="https://privacy.gov.ph" rel="noopener noreferrer" target="_blank">
            privacy.gov.ph
          </a>
          .
        </p>
      </section>

      <section>
        <h2>Age</h2>
        <p>
          JurisForge PH is for people who are at least 18 or enrolled in law school. Some official Bar
          questions describe crimes, including violent and sexual offenses.
        </p>
      </section>

      <section>
        <h2>Changes</h2>
        <p>
          If this policy changes in a way that affects you, we will say so in the app before the
          change applies.
        </p>
      </section>
    </LegalPage>
  );
}
