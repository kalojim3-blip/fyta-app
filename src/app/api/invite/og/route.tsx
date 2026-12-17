import fs from "fs/promises";
import path from "path";
import { ImageResponse } from "next/og";
import {
  buildInvitePreviewMeta,
  INVITE_APP_NAME,
  sanitizeInviterName,
} from "@/lib/invite";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OgAssets {
  regularFont: ArrayBuffer;
  boldFont: ArrayBuffer;
  iconDataUrl: string;
}

let cachedAssetsPromise: Promise<OgAssets> | null = null;

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const copy = new Uint8Array(buf.byteLength);
  copy.set(buf);
  return copy.buffer;
}

async function loadOgAssets(): Promise<OgAssets> {
  if (!cachedAssetsPromise) {
    cachedAssetsPromise = (async () => {
      const cwd = process.cwd();
      const [regularBuf, boldBuf, iconBuf] = await Promise.all([
        fs.readFile(path.join(cwd, "src", "assets", "fonts", "Ubuntu-Regular.ttf")),
        fs.readFile(path.join(cwd, "src", "assets", "fonts", "Ubuntu-Bold.ttf")),
        fs.readFile(path.join(cwd, "public", "icons", "icon-192.png")),
      ]);

      return {
        regularFont: toArrayBuffer(regularBuf),
        boldFont: toArrayBuffer(boldBuf),
        iconDataUrl: `data:image/png;base64,${iconBuf.toString("base64")}`,
      };
    })().catch((err) => {
      cachedAssetsPromise = null;
      throw err;
    });
  }

  return cachedAssetsPromise;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const inviterName = sanitizeInviterName(searchParams.get("from"));
    const meta = buildInvitePreviewMeta(inviterName);
    const assets = await loadOgAssets();
    const headlineSize = inviterName.length > 20 ? 44 : 52;

    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            padding: "42px",
            background:
              "linear-gradient(135deg, #1E6B42 0%, #2D8A56 55%, #3CA36B 100%)",
            fontFamily: "Ubuntu",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              backgroundColor: "#FFFBF2",
              borderRadius: "36px",
              border: "5px solid #1C3527",
              padding: "40px 48px",
              boxShadow: "0 14px 0 rgba(28, 53, 39, 0.25)",
            }}
          >
            {/* Επάνω γραμμή: εικονίδιο, όνομα & ετικέτα πρόσκλησης */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
                <img
                  src={assets.iconDataUrl}
                  alt={INVITE_APP_NAME}
                  width={84}
                  height={84}
                  style={{
                    width: "84px",
                    height: "84px",
                    borderRadius: "22px",
                    border: "3px solid #2D8A56",
                  }}
                />
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span
                    style={{
                      fontSize: "34px",
                      fontWeight: 700,
                      color: "#1B3A28",
                      lineHeight: 1.1,
                    }}
                  >
                    {INVITE_APP_NAME}
                  </span>
                  <span
                    style={{
                      fontSize: "19px",
                      fontWeight: 400,
                      color: "#4B6858",
                      marginTop: "4px",
                    }}
                  >
                    Βοηθός φροντίδας φυτών
                  </span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  backgroundColor: "#E3F6EA",
                  border: "2px solid #2D8A56",
                  borderRadius: "999px",
                  padding: "10px 22px",
                  color: "#185935",
                  fontSize: "21px",
                  fontWeight: 700,
                }}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#185935"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
                  <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
                </svg>
                <span>Προσωπική πρόσκληση</span>
              </div>
            </div>

            {/* Κεντρικό μήνυμα πρόσκλησης */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
                marginTop: "8px",
                marginBottom: "8px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: `${headlineSize}px`,
                  fontWeight: 700,
                  color: "#142D1F",
                  lineHeight: 1.18,
                }}
              >
                {meta.headline}
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: "26px",
                  fontWeight: 400,
                  color: "#3F594A",
                  lineHeight: 1.38,
                }}
              >
                {meta.description}
              </div>
            </div>

            {/* Κάτω γραμμή: πλεονεκτήματα + CTA */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                width: "100%",
                gap: "16px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    backgroundColor: "#F2EFE4",
                    border: "2px solid #D3CCBA",
                    borderRadius: "16px",
                    padding: "10px 16px",
                    fontSize: "19px",
                    fontWeight: 700,
                    color: "#224331",
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#2D8A56"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                  </svg>
                  <span>Έξυπνο πότισμα</span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    backgroundColor: "#F2EFE4",
                    border: "2px solid #D3CCBA",
                    borderRadius: "16px",
                    padding: "10px 16px",
                    fontSize: "19px",
                    fontWeight: 700,
                    color: "#224331",
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#2D8A56"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z" />
                  </svg>
                  <span>Αναγνώριση AI</span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    backgroundColor: "#F2EFE4",
                    border: "2px solid #D3CCBA",
                    borderRadius: "16px",
                    padding: "10px 16px",
                    fontSize: "19px",
                    fontWeight: 700,
                    color: "#224331",
                  }}
                >
                  <span>100% Δωρεάν</span>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  backgroundColor: "#2D8A56",
                  border: "3px solid #175232",
                  borderRadius: "20px",
                  padding: "14px 26px",
                  color: "#FFFFFF",
                  fontSize: "22px",
                  fontWeight: 700,
                }}
              >
                Φτιάξε προφίλ σε 1 λεπτό →
              </div>
            </div>
          </div>
        </div>
      ),
      {
        width: 1200,
        height: 630,
        fonts: [
          {
            name: "Ubuntu",
            data: assets.regularFont,
            weight: 400,
            style: "normal",
          },
          {
            name: "Ubuntu",
            data: assets.boldFont,
            weight: 700,
            style: "normal",
          },
        ],
        headers: {
          "Cache-Control":
            "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch (err) {
    console.error("Failed to generate invite OG image:", err);
    return new Response("Δεν ήταν δυνατή η δημιουργία της εικόνας προεπισκόπησης.", {
      status: 500,
    });
  }
}
