import type { Metadata } from "next";
import { InviteLanding } from "@/components/InviteLanding";
import {
  buildInviteOgImageUrl,
  buildInvitePreviewMeta,
  buildInviteUrl,
  extractQueryParamString,
  INVITE_APP_NAME,
  sanitizeInviterName,
} from "@/lib/invite";
import { getAppBaseUrl } from "@/lib/notifications";

export const dynamic = "force-dynamic";

interface InvitePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  searchParams,
}: InvitePageProps): Promise<Metadata> {
  const params = await searchParams;
  const inviterName = sanitizeInviterName(extractQueryParamString(params.from));
  const meta = buildInvitePreviewMeta(inviterName);
  const baseUrl = getAppBaseUrl();
  const inviteUrl = buildInviteUrl(baseUrl, inviterName);
  const ogImageUrl = buildInviteOgImageUrl(baseUrl, inviterName);

  return {
    title: meta.title,
    description: meta.description,
    openGraph: {
      type: "website",
      locale: "el_GR",
      siteName: INVITE_APP_NAME,
      title: meta.title,
      description: meta.description,
      url: inviteUrl,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: meta.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
      images: [ogImageUrl],
    },
  };
}

export default async function InvitePage({ searchParams }: InvitePageProps) {
  const params = await searchParams;
  const inviterName = sanitizeInviterName(extractQueryParamString(params.from));

  return <InviteLanding inviterName={inviterName} />;
}
