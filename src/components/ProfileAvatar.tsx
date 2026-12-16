"use client";

import React from "react";
import {
  PROFILE_AVATAR_ICON_OPTIONS,
  ProfileAvatarColor,
  ProfileAvatarIcon,
  resolveProfileAvatar,
} from "@/lib/types";

interface ProfileAvatarProps {
  icon: ProfileAvatarIcon | string | null | undefined;
  themeColor?: ProfileAvatarColor;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProfileAvatarProps["size"]>, string> = {
  xs: "h-5 w-5",
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
  xl: "h-24 w-24",
};

function AvatarSvg({ icon }: { icon: ProfileAvatarIcon }) {
  switch (icon) {
    case "sprout":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Γλαστράκι */}
          <path
            d="M25 50 H55 L51 67 C50.5 69 49 70 47 70 H33 C31 70 29.5 69 29 67 Z"
            fill="#E07348"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect
            x="22"
            y="45"
            width="36"
            height="7"
            rx="3.5"
            fill="#F08A5B"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Κοτσάνι & φύλλα */}
          <path
            d="M40 45 V28"
            stroke="#2B2A26"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M40 31 C26 29 20 18 24 12 C31 11 39 18 40 28 Z"
            fill="#4BB56E"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M40 28 C53 26 59 15 55 9 C48 8 41 15 40 26 Z"
            fill="#68CE87"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Χαριτωμένο προσωπάκι στη γλάστρα */}
          <circle cx="34.5" cy="58" r="2.1" fill="#2B2A26" />
          <circle cx="45.5" cy="58" r="2.1" fill="#2B2A26" />
          <circle cx="35.1" cy="57.3" r="0.7" fill="#FFFFFF" />
          <circle cx="46.1" cy="57.3" r="0.7" fill="#FFFFFF" />
          <circle cx="30.5" cy="60.5" r="2.2" fill="#F9A8A8" opacity="0.85" />
          <circle cx="49.5" cy="60.5" r="2.2" fill="#F9A8A8" opacity="0.85" />
          <path
            d="M37 61.5 Q40 64.5 43 61.5"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "sunflower":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Πέταλα */}
          <g fill="#F8C838" stroke="#2B2A26" strokeWidth="2.2">
            <ellipse cx="40" cy="14" rx="5.5" ry="10" />
            <ellipse cx="40" cy="66" rx="5.5" ry="10" />
            <ellipse cx="14" cy="40" rx="10" ry="5.5" />
            <ellipse cx="66" cy="40" rx="10" ry="5.5" />
            <ellipse cx="21.5" cy="21.5" rx="5.5" ry="10" transform="rotate(-45 21.5 21.5)" />
            <ellipse cx="58.5" cy="21.5" rx="5.5" ry="10" transform="rotate(45 58.5 21.5)" />
            <ellipse cx="21.5" cy="58.5" rx="5.5" ry="10" transform="rotate(45 21.5 58.5)" />
            <ellipse cx="58.5" cy="58.5" rx="5.5" ry="10" transform="rotate(-45 58.5 58.5)" />
          </g>
          {/* Κέντρο */}
          <circle
            cx="40"
            cy="40"
            r="17"
            fill="#8D5524"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Χαριτωμένα μάτια & χαμόγελο */}
          <circle cx="34" cy="38" r="2.3" fill="#FFFDF6" />
          <circle cx="46" cy="38" r="2.3" fill="#FFFDF6" />
          <circle cx="34.5" cy="38.2" r="1.1" fill="#2B2A26" />
          <circle cx="46.5" cy="38.2" r="1.1" fill="#2B2A26" />
          <circle cx="30" cy="42.5" r="2.4" fill="#F99F8D" opacity="0.85" />
          <circle cx="50" cy="42.5" r="2.4" fill="#F99F8D" opacity="0.85" />
          <path
            d="M36 44 Q40 48 44 44"
            fill="none"
            stroke="#FFFDF6"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "cactus":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Πλαϊνά χεράκια κάκτου */}
          <path
            d="M27 42 H22 C18.5 42 17 39.5 17 35.5 V29 C17 26.5 19 25 21 25 C23 25 25 26.5 25 29 V35 H27"
            fill="#56B86C"
            stroke="#2B2A26"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M53 38 H58 C61.5 38 63 35.5 63 31.5 V26 C63 23.5 61 22 59 22 C57 22 55 23.5 55 26 V31 H53"
            fill="#56B86C"
            stroke="#2B2A26"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          {/* Σώμα κάκτου */}
          <rect
            x="27"
            y="18"
            width="26"
            height="34"
            rx="13"
            fill="#66C97B"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Λουλουδάκι στο κεφάλι */}
          <circle cx="40" cy="14" r="5" fill="#FF7999" stroke="#2B2A26" strokeWidth="2" />
          <circle cx="40" cy="14" r="1.8" fill="#FFE066" />
          {/* Γλάστρα */}
          <path
            d="M26 51 H54 L50.5 68 H29.5 Z"
            fill="#D96E43"
            stroke="#2B2A26"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <rect
            x="24"
            y="47"
            width="32"
            height="6"
            rx="3"
            fill="#EB8559"
            stroke="#2B2A26"
            strokeWidth="2.3"
          />
          {/* Μάτια & χαμόγελο */}
          <circle cx="35" cy="32" r="2.2" fill="#2B2A26" />
          <circle cx="45" cy="32" r="2.2" fill="#2B2A26" />
          <circle cx="35.6" cy="31.3" r="0.8" fill="#FFFFFF" />
          <circle cx="45.6" cy="31.3" r="0.8" fill="#FFFFFF" />
          <circle cx="31.5" cy="35.5" r="2.1" fill="#FF9E9E" opacity="0.85" />
          <circle cx="48.5" cy="35.5" r="2.1" fill="#FF9E9E" opacity="0.85" />
          <path
            d="M37 36.5 Q40 39.5 43 36.5"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );

    case "cat":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Αυτιά */}
          <polygon
            points="19,35 20,14 35,24"
            fill="#F4A261"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon
            points="61,35 60,14 45,24"
            fill="#F4A261"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="23,31 23.5,19.5 32,25" fill="#FFC2C2" />
          <polygon points="57,31 56.5,19.5 48,25" fill="#FFC2C2" />
          {/* Κεφάλι */}
          <ellipse
            cx="40"
            cy="44"
            rx="23"
            ry="20"
            fill="#F8B478"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Ρίγες μετώπου */}
          <path d="M40 24.5 V31" stroke="#D17B3A" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M34 26 L36 31" stroke="#D17B3A" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M46 26 L44 31" stroke="#D17B3A" strokeWidth="2.3" strokeLinecap="round" />
          {/* Μάτια */}
          <circle cx="31.5" cy="42.5" r="2.8" fill="#2B2A26" />
          <circle cx="48.5" cy="42.5" r="2.8" fill="#2B2A26" />
          <circle cx="32.4" cy="41.5" r="1" fill="#FFFFFF" />
          <circle cx="49.4" cy="41.5" r="1" fill="#FFFFFF" />
          {/* Μάγουλα */}
          <circle cx="25.5" cy="48" r="2.8" fill="#FF9AA2" opacity="0.8" />
          <circle cx="54.5" cy="48" r="2.8" fill="#FF9AA2" opacity="0.8" />
          {/* Μύτη & στοματάκι */}
          <polygon points="37.5,47 42.5,47 40,50" fill="#FF758F" />
          <path
            d="M35.5 52 Q38 54.5 40 51.5 Q42 54.5 44.5 52"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Μουστάκια */}
          <path d="M14 45 L24 46.5 M14 50 L24 49.5" stroke="#2B2A26" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M66 45 L56 46.5 M66 50 L56 49.5" stroke="#2B2A26" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case "puppy":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Πεσμένα αυτάκια */}
          <ellipse
            cx="18"
            cy="42"
            rx="7"
            ry="14"
            transform="rotate(14 18 42)"
            fill="#A66A38"
            stroke="#2B2A26"
            strokeWidth="2.4"
          />
          <ellipse
            cx="62"
            cy="42"
            rx="7"
            ry="14"
            transform="rotate(-14 62 42)"
            fill="#A66A38"
            stroke="#2B2A26"
            strokeWidth="2.4"
          />
          {/* Κεφάλι */}
          <ellipse
            cx="40"
            cy="43"
            rx="21"
            ry="19.5"
            fill="#F3C78E"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Κηλίδα ματιού */}
          <circle cx="31.5" cy="40" r="6.5" fill="#C4864D" opacity="0.6" />
          {/* Μουσούδα */}
          <ellipse cx="40" cy="49.5" rx="10" ry="7.5" fill="#FFF2DC" />
          {/* Μάτια */}
          <circle cx="31.5" cy="40" r="2.7" fill="#2B2A26" />
          <circle cx="48.5" cy="40" r="2.7" fill="#2B2A26" />
          <circle cx="32.4" cy="39" r="1" fill="#FFFFFF" />
          <circle cx="49.4" cy="39" r="1" fill="#FFFFFF" />
          {/* Μυτούλα & γλωσσίτσα */}
          <ellipse cx="40" cy="46.5" rx="3.8" ry="2.6" fill="#2B2A26" />
          <path d="M38.5 53.5 Q40 58 41.5 53.5 Z" fill="#FF758F" stroke="#2B2A26" strokeWidth="1.4" />
          <path
            d="M36 51.5 Q38.5 54 40 51.5 Q41.5 54 44 51.5"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case "fox":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Αυτιά αλεπούς */}
          <polygon
            points="17,37 19,14 35,25"
            fill="#EB6B34"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon
            points="63,37 61,14 45,25"
            fill="#EB6B34"
            stroke="#2B2A26"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon points="21,32 22,19.5 31,26" fill="#FFF2E2" />
          <polygon points="59,32 58,19.5 49,26" fill="#FFF2E2" />
          {/* Πρόσωπο */}
          <path
            d="M17 42 C17 29 27 23 40 23 C53 23 63 29 63 42 C63 54 51 63 40 63 C29 63 17 54 17 42 Z"
            fill="#F27B3B"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Λευκά μάγουλα */}
          <path
            d="M18 44 C24 41 34 45 40 56 C30 61 20 53 18 44 Z"
            fill="#FFF7EE"
          />
          <path
            d="M62 44 C56 41 46 45 40 56 C50 61 60 53 62 44 Z"
            fill="#FFF7EE"
          />
          {/* Μάτια & μύτη */}
          <circle cx="31" cy="40" r="2.7" fill="#2B2A26" />
          <circle cx="49" cy="40" r="2.7" fill="#2B2A26" />
          <circle cx="31.9" cy="39" r="0.95" fill="#FFFFFF" />
          <circle cx="49.9" cy="39" r="0.95" fill="#FFFFFF" />
          <circle cx="40" cy="52.5" r="3" fill="#2B2A26" />
          <path
            d="M36.5 56 Q40 58.5 43.5 56"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case "owl":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Τουφάκια αυτιών */}
          <polygon
            points="21,28 17,15 31,21"
            fill="#8D75B8"
            stroke="#2B2A26"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <polygon
            points="59,28 63,15 49,21"
            fill="#8D75B8"
            stroke="#2B2A26"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Σώμα */}
          <ellipse
            cx="40"
            cy="44"
            rx="22"
            ry="23"
            fill="#9B84C4"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Κοιλίτσα */}
          <ellipse cx="40" cy="55" rx="13" ry="10" fill="#ECE6F7" />
          {/* Μεγάλα μάτια */}
          <circle cx="31" cy="37" r="8.5" fill="#FFFFFF" stroke="#2B2A26" strokeWidth="2.2" />
          <circle cx="49" cy="37" r="8.5" fill="#FFFFFF" stroke="#2B2A26" strokeWidth="2.2" />
          <circle cx="31.5" cy="37" r="4" fill="#2B2A26" />
          <circle cx="48.5" cy="37" r="4" fill="#2B2A26" />
          <circle cx="32.8" cy="35.5" r="1.4" fill="#FFFFFF" />
          <circle cx="49.8" cy="35.5" r="1.4" fill="#FFFFFF" />
          {/* Ράμφος */}
          <polygon
            points="36.5,42.5 43.5,42.5 40,48.5"
            fill="#F6AE2D"
            stroke="#2B2A26"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "frog":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Εξογκώματα ματιών */}
          <circle cx="27" cy="26" r="9.5" fill="#63C76A" stroke="#2B2A26" strokeWidth="2.5" />
          <circle cx="53" cy="26" r="9.5" fill="#63C76A" stroke="#2B2A26" strokeWidth="2.5" />
          {/* Πρόσωπο */}
          <ellipse
            cx="40"
            cy="46"
            rx="24"
            ry="18"
            fill="#63C76A"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          <ellipse cx="40" cy="52" rx="17" ry="10" fill="#DDF7D5" />
          {/* Μάτια */}
          <circle cx="27" cy="26" r="5.6" fill="#FFFFFF" />
          <circle cx="53" cy="26" r="5.6" fill="#FFFFFF" />
          <circle cx="27.5" cy="26" r="3" fill="#2B2A26" />
          <circle cx="52.5" cy="26" r="3" fill="#2B2A26" />
          <circle cx="28.4" cy="24.8" r="1.1" fill="#FFFFFF" />
          <circle cx="53.4" cy="24.8" r="1.1" fill="#FFFFFF" />
          {/* Μάγουλα & μεγάλο χαμόγελο */}
          <circle cx="24" cy="45" r="3.2" fill="#FF9AA2" opacity="0.85" />
          <circle cx="56" cy="45" r="3.2" fill="#FF9AA2" opacity="0.85" />
          <path
            d="M30 47 Q40 54 50 47"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );

    case "bee":
      return (
        <svg viewBox="0 0 80 80" className="h-full w-full" aria-hidden="true">
          {/* Φτερά */}
          <ellipse
            cx="26"
            cy="24"
            rx="10"
            ry="13"
            transform="rotate(-24 26 24)"
            fill="#E3F5FF"
            stroke="#2B2A26"
            strokeWidth="2.3"
          />
          <ellipse
            cx="54"
            cy="24"
            rx="10"
            ry="13"
            transform="rotate(24 54 24)"
            fill="#E3F5FF"
            stroke="#2B2A26"
            strokeWidth="2.3"
          />
          {/* Σώμα */}
          <ellipse
            cx="40"
            cy="46"
            rx="21"
            ry="18"
            fill="#FFD447"
            stroke="#2B2A26"
            strokeWidth="2.5"
          />
          {/* Ρίγες μέλισσας */}
          <path d="M23 48 H57" stroke="#2B2A26" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M27 56 H53" stroke="#2B2A26" strokeWidth="4" strokeLinecap="round" />
          {/* Κεραίες */}
          <path d="M34 29 Q30 20 26 21" fill="none" stroke="#2B2A26" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46 29 Q50 20 54 21" fill="none" stroke="#2B2A26" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="26" cy="21" r="2.2" fill="#2B2A26" />
          <circle cx="54" cy="21" r="2.2" fill="#2B2A26" />
          {/* Μάτια & χαμόγελο */}
          <circle cx="33" cy="38" r="2.5" fill="#2B2A26" />
          <circle cx="47" cy="38" r="2.5" fill="#2B2A26" />
          <circle cx="33.8" cy="37.2" r="0.9" fill="#FFFFFF" />
          <circle cx="47.8" cy="37.2" r="0.9" fill="#FFFFFF" />
          <circle cx="27.5" cy="42" r="2.4" fill="#FF9AA2" opacity="0.85" />
          <circle cx="52.5" cy="42" r="2.4" fill="#FF9AA2" opacity="0.85" />
          <path
            d="M37 41.5 Q40 44.5 43 41.5"
            fill="none"
            stroke="#2B2A26"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function ProfileAvatar({
  icon,
  size = "md",
  className = "",
}: ProfileAvatarProps) {
  const resolved = resolveProfileAvatar(icon);
  const opt =
    PROFILE_AVATAR_ICON_OPTIONS.find((item) => item.value === resolved) ??
    PROFILE_AVATAR_ICON_OPTIONS[0];

  const isTiny = size === "xs";

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full select-none ${SIZE_CLASSES[size]} ${
        isTiny ? "border" : "border-2 shadow-[0_3px_0_var(--shadow-hard)]"
      } ${className}`}
      style={{
        backgroundColor: opt.bg,
        borderColor: opt.ring,
      }}
    >
      <AvatarSvg icon={resolved} />
    </span>
  );
}
