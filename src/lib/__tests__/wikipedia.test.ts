import { describe, expect, it, vi } from "vitest";
import { SpeciesCandidate } from "../types";
import {
  attachWikipediaPreviews,
  fetchWikipediaPlantImage,
  isUsablePlantImageUrl,
} from "../wikipedia";

describe("wikipedia plant image fetcher", () => {
  it("validates wikimedia/wikipedia photo URLs and rejects SVGs or maps", () => {
    expect(
      isUsablePlantImageUrl(
        "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Monstera.jpg/330px-Monstera.jpg"
      )
    ).toBeTruthy();
    expect(
      isUsablePlantImageUrl("https://upload.wikimedia.org/wikipedia/commons/a/ab/Aloe.jpg")
    ).toBeTruthy();
    expect(
      isUsablePlantImageUrl("https://upload.wikimedia.org/wikipedia/commons/a/ab/Plant.svg")
    ).toBeNull();
    expect(
      isUsablePlantImageUrl(
        "https://upload.wikimedia.org/wikipedia/commons/a/ab/Flag_of_Greece.png"
      )
    ).toBeNull();
    expect(isUsablePlantImageUrl("http://upload.wikimedia.org/a.jpg")).toBeNull();
    expect(isUsablePlantImageUrl("https://example.com/plant.jpg")).toBeNull();
  });

  it("uses English REST summary first for scientificName", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        type: "standard",
        thumbnail: {
          source:
            "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Monstera_deliciosa2.jpg/330px-Monstera_deliciosa2.jpg",
        },
      }),
    });

    const url = await fetchWikipediaPlantImage(
      { name: "Μονστέρα", scientificName: "Monstera deliciosa" },
      fetchMock as unknown as typeof fetch
    );

    expect(url).toContain("Monstera_deliciosa2.jpg");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "en.wikipedia.org/api/rest_v1/page/summary/Monstera_deliciosa"
    );
  });

  it("falls back to search API and Greek Wikipedia when REST summary misses", async () => {
    const fetchMock = vi
      .fn()
      // 1. EN REST summary (scientificName) -> 404
      .mockResolvedValueOnce({ ok: false })
      // 2. EN Search (scientificName) -> SVG only (rejected)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          query: {
            pages: {
              "1": {
                index: 1,
                thumbnail: {
                  source:
                    "https://upload.wikimedia.org/wikipedia/commons/a/ab/Map_icon.svg",
                },
              },
            },
          },
        }),
      })
      // 3. EN REST summary (genus) -> disambiguation
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          type: "disambiguation",
          thumbnail: {
            source: "https://thumb.wikimedia.org/wikipedia/commons/a/a1/Disambig.jpg",
          },
        }),
      })
      // 4. EL Search (name) -> hit!
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          query: {
            pages: {
              "10": {
                index: 1,
                thumbnail: {
                  source:
                    "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Basil.jpg/320px-Basil.jpg",
                },
              },
            },
          },
        }),
      });

    const url = await fetchWikipediaPlantImage(
      { name: "Βασιλικός", scientificName: "Ocimum basilicum" },
      fetchMock as unknown as typeof fetch
    );

    expect(url).toContain("Basil.jpg");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("returns null gracefully on network errors and attaches previews in parallel", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("Unknownus") || url.includes("%CE%86%CE%B3%CE%BD%CF%89%CF%83%CF%84%CE%BF")) {
        throw new Error("timeout");
      }
      return {
        ok: true,
        json: async () => ({
          type: "standard",
          thumbnail: {
            source: "https://thumb.wikimedia.org/wikipedia/commons/1/16/Ficus.jpg",
          },
        }),
      };
    });

    const candidates: SpeciesCandidate[] = [
      {
        name: "Άγνωστο",
        scientificName: "Unknownus",
        subtitle: "Δοκιμή",
        careProfile: {
          speciesProfile: "tropical",
          baseFrequencyDays: 7,
          checkDepthMinCm: 3,
          checkDepthMaxCm: 4,
          waterFactor: 1.0,
          noDrainageSensitivity: "medium",
        },
      },
      {
        name: "Φίκος",
        scientificName: "Ficus elastica",
        subtitle: "Φυτό εσωτερικού χώρου",
        careProfile: {
          speciesProfile: "tropical",
          baseFrequencyDays: 8,
          checkDepthMinCm: 3,
          checkDepthMaxCm: 5,
          waterFactor: 1.0,
          noDrainageSensitivity: "medium",
        },
      },
    ];

    const enriched = await attachWikipediaPreviews(
      candidates,
      fetchMock as unknown as typeof fetch
    );

    expect(enriched[0].previewImageUrl).toBeNull();
    expect(enriched[1].previewImageUrl).toContain("Ficus.jpg");
  });
});
