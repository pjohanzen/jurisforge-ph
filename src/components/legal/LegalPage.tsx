import { PageShell } from "@/components/ui/PageShell";
import {
  OPERATOR_ADDRESS_FALLBACK,
  OPERATOR_LEGAL_NAME_FALLBACK,
  getOperatorAddress,
  getOperatorLegalName,
  isLegalReviewed,
} from "@/lib/env";
import { getSupportEmail, SUPPORT_EMAIL_FALLBACK } from "@/lib/support";

export function LegalPage({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <PageShell width="reading" eyebrow={`Last updated ${updated}`} title={title} description={intro}>
      {!isLegalReviewed() && (
        <p className="mb-6 text-[13px] leading-relaxed text-ink-secondary">
          This page is a draft and is being reviewed before launch.
        </p>
      )}
      <article className="space-y-8 text-[15px] leading-relaxed text-ink-secondary [&_a]:text-accent-primary [&_a]:underline [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mt-1.5 [&_p]:mt-2 [&_section]:scroll-mt-20 [&_strong]:font-semibold [&_strong]:text-ink [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </article>
    </PageShell>
  );
}

/** Google Play requires a reachable contact, so a missing one must be visible, never invented. */
export function SupportContact() {
  const email = getSupportEmail();
  return email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    <span>{SUPPORT_EMAIL_FALLBACK}</span>
  );
}

export function OperatorLegalName() {
  return <span>{getOperatorLegalName() ?? OPERATOR_LEGAL_NAME_FALLBACK}</span>;
}

export function OperatorAddress() {
  return <span>{getOperatorAddress() ?? OPERATOR_ADDRESS_FALLBACK}</span>;
}
