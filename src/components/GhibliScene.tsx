"use client";

import React from "react";
import { ProfileAvatarColor } from "@/lib/types";

export function GhibliHeaderBackdrop({ theme }: { theme: ProfileAvatarColor }) {
  if (theme === "amber") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        {/* Ζεστές διαγώνιες ακτίνες ηλιοβασιλέματος */}
        <svg
          viewBox="0 0 420 180"
          className="h-full w-full opacity-95"
          preserveAspectRatio="xMidYMid slice"
        >
          <polygon
            points="250,0 350,0 245,180 155,180"
            fill="#FFE29A"
            fillOpacity="0.18"
          />
          <polygon
            points="355,0 420,0 365,180 285,180"
            fill="#FFEBB8"
            fillOpacity="0.16"
          />

          {/* Καρτούνι παράθυρο σπιτιού Ghibli στα δεξιά */}
          <g transform="translate(292, 16)">
            <rect
              x="0"
              y="0"
              width="98"
              height="112"
              rx="14"
              fill="#FFE4B5"
              fillOpacity="0.35"
              stroke="#5C2414"
              strokeOpacity="0.45"
              strokeWidth="2.4"
            />
            <line
              x1="49"
              y1="2"
              x2="49"
              y2="110"
              stroke="#5C2414"
              strokeOpacity="0.42"
              strokeWidth="2.4"
            />
            <line
              x1="2"
              y1="56"
              x2="96"
              y2="56"
              stroke="#5C2414"
              strokeOpacity="0.42"
              strokeWidth="2.4"
            />
            <circle cx="72" cy="30" r="14" fill="#FFD166" fillOpacity="0.55" />
          </g>

          {/* Καρτούνι κισσός στην κάτω δεξιά γωνία */}
          <g
            stroke="#5C2414"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.72"
          >
            <path d="M325,180 Q355,148 408,128" fill="none" />
            <path
              d="M348,158 C332,140 342,120 362,132 C368,144 360,156 348,158 Z"
              fill="#84B865"
            />
            <path
              d="M376,142 C372,118 394,110 404,126 C400,140 388,144 376,142 Z"
              fill="#6A9F4D"
            />
            <path
              d="M396,158 C398,136 418,136 420,154 C412,166 402,166 396,158 Z"
              fill="#99CA76"
            />
          </g>

          {/* Ζεστά φύλλα επάνω αριστερά */}
          <g
            stroke="#5C2414"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.5"
          >
            <path
              d="M-6,22 C18,6 34,18 22,38 C8,42 -4,34 -6,22 Z"
              fill="#F7C272"
            />
            <path
              d="M18,6 C36,-8 54,4 42,22 C28,26 20,18 18,6 Z"
              fill="#92BF6D"
            />
          </g>

          {/* Λαμπερές σπίθες */}
          <g fill="#FFF5C8" opacity="0.85">
            <path d="M265,34 L268,42 L276,45 L268,48 L265,56 L262,48 L254,45 L262,42 Z" />
            <circle cx="242" cy="68" r="2.5" />
            <circle cx="298" cy="146" r="2" />
          </g>
        </svg>
      </div>
    );
  }

  if (theme === "sky") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        <svg
          viewBox="0 0 420 180"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* Χαρούμενος καρτούνι ήλιος επάνω δεξιά */}
          <g transform="translate(362, 32)">
            <circle
              cx="0"
              cy="0"
              r="24"
              fill="#FFE066"
              stroke="#195887"
              strokeOpacity="0.45"
              strokeWidth="2.2"
            />
            <circle cx="-6" cy="-6" r="7" fill="#FFF7C2" opacity="0.7" />
          </g>

          {/* Αφράτα cel-shaded σύννεφα Miyazaki */}
          <g stroke="#195887" strokeOpacity="0.42" strokeWidth="2.2">
            <path
              d="M210,56 C210,41 224,31 238,35 C246,20 272,20 280,36 C295,33 308,44 306,58 Z"
              fill="#FFFFFF"
              fillOpacity="0.86"
            />
            <path
              d="M213,56 L304,56 C303,50 296,47 288,49 C280,43 240,43 226,49 C219,48 214,52 213,56 Z"
              fill="#CDE9FA"
              stroke="none"
            />

            <path
              d="M274,158 C274,132 296,114 320,122 C334,94 378,94 392,120 C414,116 432,134 430,158 Z"
              fill="#FFFFFF"
              fillOpacity="0.88"
            />
            <path
              d="M277,156 L426,156 C424,145 412,141 398,144 C382,133 326,134 302,144 C290,141 279,147 277,156 Z"
              fill="#C7E7FA"
              stroke="none"
            />
          </g>

          {/* Πράσινα φυλλαράκια στον αέρα */}
          <g
            stroke="#1B5636"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <g transform="translate(244, 126) rotate(-18)">
              <path
                d="M0,10 C8,-4 22,-4 26,8 C16,16 6,16 0,10 Z"
                fill="#73D47E"
              />
              <line x1="4" y1="9" x2="20" y2="7" />
            </g>
            <g transform="translate(342, 78) rotate(22)">
              <path
                d="M0,8 C6,-3 18,-3 22,7 C13,13 5,13 0,8 Z"
                fill="#59C16A"
              />
              <line x1="3" y1="8" x2="17" y2="6" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  // Προεπιλογή: "emerald" — Βοτανικός Κήπος
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
    >
      <svg
        viewBox="0 0 420 180"
        className="h-full w-full"
        preserveAspectRatio="xMidYMid slice"
      >
        {/* Αφράτα μικρά συννεφάκια στο βάθος */}
        <g stroke="#194D2E" strokeOpacity="0.32" strokeWidth="2">
          <path
            d="M236,46 C236,34 248,26 260,30 C268,18 288,18 295,31 C307,29 317,38 315,48 Z"
            fill="#FFFDF5"
            fillOpacity="0.52"
          />
        </g>

        {/* Καρτούνι φύλλα μονστέρας & φτέρης επάνω δεξιά */}
        <g
          stroke="#194D2E"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.82"
        >
          <path
            d="M342,-8 C332,20 342,46 368,54 C394,48 408,22 400,-8 Z"
            fill="#6FD182"
          />
          <path d="M368,-4 L368,48" fill="none" />
          <path d="M368,14 L350,8" fill="none" />
          <path d="M368,26 L388,18" fill="none" />

          <path
            d="M394,24 C374,34 370,56 384,74 C404,78 424,62 426,38 Z"
            fill="#A6E69E"
          />
          <path d="M388,68 L416,42" fill="none" />
        </g>

        {/* Καρτούνι βλαστάρι κάτω δεξιά */}
        <g
          stroke="#194D2E"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.82"
        >
          <path d="M350,182 Q368,144 402,126" fill="none" />
          <path
            d="M362,158 C346,144 352,124 370,132 C376,142 372,154 362,158 Z"
            fill="#8FE08E"
          />
          <path
            d="M384,140 C376,120 396,108 408,124 C404,136 394,142 384,140 Z"
            fill="#66C978"
          />
          <path
            d="M398,154 C402,138 418,138 422,152 C414,162 404,162 398,154 Z"
            fill="#A6E69E"
          />
        </g>

        {/* Χρυσές πινελιές φωτός */}
        <g fill="#FFF2A6" opacity="0.9">
          <path d="M312,84 L315,91 L322,94 L315,97 L312,104 L309,97 L302,94 L309,91 Z" />
          <circle cx="288" cy="126" r="2.6" />
          <circle cx="332" cy="144" r="2" />
        </g>
      </svg>
    </div>
  );
}

export function CartoonPlantIcon({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* Φύλλα */}
      <path
        d="M32,34 C18,32 10,18 18,11 C28,12 34,22 32,34 Z"
        fill="#58BF71"
        stroke="#1F3A26"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M32,34 C46,32 54,18 46,11 C36,12 30,22 32,34 Z"
        fill="#7AD689"
        stroke="#1F3A26"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M32,34 C25,20 26,8 32,6 C38,8 39,20 32,34 Z"
        fill="#44A85E"
        stroke="#1F3A26"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Γλαστράκι τερακότας */}
      <polygon
        points="19,38 45,38 41,57 23,57"
        fill="#E0754E"
        stroke="#4A2113"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <rect
        x="16"
        y="33"
        width="32"
        height="7"
        rx="3.5"
        fill="#EB8862"
        stroke="#4A2113"
        strokeWidth="2.8"
      />
      <line
        x1="24"
        y1="43"
        x2="26"
        y2="53"
        stroke="#FFC5AC"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CartoonAllDoneScene({ className = "h-20 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 92" className={className} aria-hidden="true">
      {/* Μικρός ήλιος */}
      <circle
        cx="94"
        cy="22"
        r="12"
        fill="#FFD452"
        stroke="#5C3C12"
        strokeWidth="2.5"
      />
      <circle cx="90" cy="18" r="3.5" fill="#FFF3B0" />

      {/* Καρτούνι ποτιστήρι */}
      <g stroke="#1E3A2A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {/* Χερούλι */}
        <path d="M52,34 C34,26 24,42 36,56" fill="none" strokeWidth="4" />
        {/* Σώμα */}
        <rect x="38" y="34" width="38" height="34" rx="10" fill="#63C784" />
        <path d="M44,41 L68,41" stroke="#A6EDC0" strokeWidth="3" />
        {/* Στόμιο */}
        <path d="M76,52 L96,36 L101,41 L76,60 Z" fill="#4EB06E" />
        <ellipse
          cx="100"
          cy="38"
          rx="4"
          ry="6"
          transform="rotate(-35 100 38)"
          fill="#FFE082"
        />
        {/* Χαμόγελο */}
        <circle cx="51" cy="49" r="2" fill="#1E3A2A" stroke="none" />
        <circle cx="63" cy="49" r="2" fill="#1E3A2A" stroke="none" />
        <path d="M53,55 Q57,59 61,55" fill="none" strokeWidth="2.2" />
      </g>

      {/* Σταγονίτσες */}
      <g fill="#7AD7FF" stroke="#195887" strokeWidth="1.8">
        <path d="M107,49 C107,49 111,55 109,58 C107,60 105,59 105,57 C104,54 107,49 107,49 Z" />
        <path d="M98,58 C98,58 102,64 100,67 C98,69 96,68 96,66 C95,63 98,58 98,58 Z" />
      </g>

      {/* Χαρούμενο βλαστάρι */}
      <g stroke="#1E3A2A" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M22,78 L22,62" fill="none" strokeLinecap="round" />
        <path d="M22,68 C12,66 10,56 18,54 C24,56 24,62 22,68 Z" fill="#82DC8B" />
        <path d="M22,66 C32,64 34,54 26,52 C20,54 20,60 22,66 Z" fill="#5AC470" />
      </g>
    </svg>
  );
}

export function ThemePreviewSwatch({ themeKey }: { themeKey: ProfileAvatarColor }) {
  const palette =
    themeKey === "amber"
      ? {
          bg: "#FDF1DF",
          header: "#E16B3E",
          headerBorder: "#8C311A",
          card: "#FFF9F0",
          cardBorder: "#5C3522",
          btn: "#DF643B",
          accent: "#E8A329",
        }
      : themeKey === "sky"
        ? {
            bg: "#F2FAFF",
            header: "#3899D6",
            headerBorder: "#195887",
            card: "#FFFFFF",
            cardBorder: "#244C70",
            btn: "#2D8ED0",
            accent: "#F0674D",
          }
        : {
            bg: "#FFF8E7",
            header: "#3FA367",
            headerBorder: "#1C5A37",
            card: "#FFFDF6",
            cardBorder: "#2B4A31",
            btn: "#349B5F",
            accent: "#E86A42",
          };

  return (
    <div
      className="relative h-14 w-12 shrink-0 overflow-hidden rounded-xl border-2 p-1 shadow-xs"
      style={{
        backgroundColor: palette.bg,
        borderColor: palette.cardBorder,
      }}
      aria-hidden="true"
    >
      <div
        className="h-4 w-full rounded-md border"
        style={{
          backgroundColor: palette.header,
          borderColor: palette.headerBorder,
        }}
      />
      <div
        className="mt-1 rounded-md border p-1"
        style={{
          backgroundColor: palette.card,
          borderColor: `${palette.cardBorder}55`,
        }}
      >
        <div className="flex items-center justify-between gap-0.5">
          <span
            className="h-1.5 w-4 rounded-full"
            style={{ backgroundColor: palette.cardBorder, opacity: 0.45 }}
          />
          <span
            className="h-1.5 w-2 rounded-full"
            style={{ backgroundColor: palette.accent }}
          />
        </div>
        <div
          className="mt-1 h-2 w-full rounded-sm"
          style={{ backgroundColor: palette.btn }}
        />
      </div>
    </div>
  );
}
