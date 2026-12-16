import { SpeciesCandidate } from "./types";

const USER_AGENT = "FytaApp/1.0 (https://fyta-app.vercel.app)";
const WIKIPEDIA_TIMEOUT_MS = 3000;

const REJECTED_IMAGE_PATTERNS =
  /(Flag_of_|Map_|Commons-logo|Wiki_letter|Question_book|Disambig|Ambox_)/i;

/**
 * Ελέγχει ότι το URL προέρχεται από Wikimedia/Wikipedia και είναι κανονική φωτογραφία (όχι SVG/χάρτης/εικονίδιο).
 */
export function isUsablePlantImageUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://") || trimmed.length > 1000) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host.endsWith("wikimedia.org") && !host.endsWith("wikipedia.org")) {
    return null;
  }

  if (/\.svg(\?|$)/i.test(parsed.pathname) || REJECTED_IMAGE_PATTERNS.test(trimmed)) {
    return null;
  }

  return trimmed;
}

async function fetchJsonWithTimeout(
  url: string,
  fetchImpl: typeof fetch
): Promise<unknown> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), WIKIPEDIA_TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchRestSummaryImage(
  lang: "en" | "el",
  title: string,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const slug = encodeURIComponent(title.trim().replace(/\s+/g, "_"));
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${slug}`;
  const data = (await fetchJsonWithTimeout(url, fetchImpl)) as {
    type?: string;
    thumbnail?: { source?: string };
  } | null;

  if (!data || data.type === "disambiguation") {
    return null;
  }

  return isUsablePlantImageUrl(data.thumbnail?.source);
}

async function fetchSearchThumbnail(
  lang: "en" | "el",
  query: string,
  fetchImpl: typeof fetch
): Promise<string | null> {
  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query&generator=search` +
    `&gsrsearch=${encodeURIComponent(query.trim())}&gsrlimit=3` +
    `&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json`;
  const data = (await fetchJsonWithTimeout(url, fetchImpl)) as {
    query?: {
      pages?: Record<
        string,
        { index?: number; thumbnail?: { source?: string } }
      >;
    };
  } | null;

  const pages = Object.values(data?.query?.pages ?? {}).sort(
    (a, b) => (a.index ?? 99) - (b.index ?? 99)
  );

  for (const page of pages) {
    const usable = isUsablePlantImageUrl(page.thumbnail?.source);
    if (usable) return usable;
  }

  return null;
}

/**
 * Αναζητά χαρακτηριστική φωτογραφία φυτού από τη Wikipedia (100% δωρεάν).
 */
export async function fetchWikipediaPlantImage(
  params: { name: string; scientificName?: string },
  fetchImpl: typeof fetch = fetch
): Promise<string | null> {
  try {
    const cleanSci = params.scientificName?.trim() || "";
    const cleanName = params.name.trim();

    if (cleanSci) {
      const restHit = await fetchRestSummaryImage("en", cleanSci, fetchImpl);
      if (restHit) return restHit;

      const searchHit = await fetchSearchThumbnail("en", cleanSci, fetchImpl);
      if (searchHit) return searchHit;

      const words = cleanSci.split(/\s+/).filter(Boolean);
      if (words.length >= 2) {
        const genusHit = await fetchRestSummaryImage("en", words[0], fetchImpl);
        if (genusHit) return genusHit;
      }
    }

    if (cleanName) {
      const elHit = await fetchSearchThumbnail("el", cleanName, fetchImpl);
      if (elHit) return elHit;

      const enHit = await fetchSearchThumbnail("en", `${cleanName} plant`, fetchImpl);
      if (enHit) return enHit;
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Εμπλουτίζει παράλληλα τις προτάσεις ειδών με φωτογραφία προεπισκόπησης από τη Wikipedia.
 */
export async function attachWikipediaPreviews(
  candidates: SpeciesCandidate[],
  fetchImpl: typeof fetch = fetch
): Promise<SpeciesCandidate[]> {
  const results = await Promise.allSettled(
    candidates.map((candidate) =>
      fetchWikipediaPlantImage(
        {
          name: candidate.name,
          scientificName: candidate.scientificName ?? candidate.careProfile.scientificName,
        },
        fetchImpl
      )
    )
  );

  return candidates.map((candidate, idx) => {
    const settled = results[idx];
    const previewImageUrl =
      settled && settled.status === "fulfilled" ? settled.value : null;
    return {
      ...candidate,
      previewImageUrl,
    };
  });
}
