import {
  Alegreya,
  EB_Garamond,
  Playpen_Sans,
  Press_Start_2P,
  Ubuntu,
  Ubuntu_Mono,
} from "next/font/google";

export const ubuntu = Ubuntu({
  subsets: ["greek", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-ubuntu",
  display: "swap",
  preload: true,
});

export const playpenSans = Playpen_Sans({
  subsets: ["greek", "latin"],
  weight: ["600", "700", "800"],
  variable: "--font-playpen",
  display: "swap",
  preload: true,
});

export const ubuntuMono = Ubuntu_Mono({
  subsets: ["greek", "latin"],
  weight: ["400", "700"],
  variable: "--font-ubuntu-mono",
  display: "swap",
  preload: false,
});

export const pressStart2P = Press_Start_2P({
  subsets: ["greek", "latin"],
  weight: "400",
  variable: "--font-press-start",
  display: "swap",
  preload: false,
});

export const alegreya = Alegreya({
  subsets: ["greek", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-alegreya",
  display: "swap",
  preload: false,
});

export const ebGaramond = EB_Garamond({
  subsets: ["greek", "latin"],
  weight: ["600", "700", "800"],
  variable: "--font-eb-garamond",
  display: "swap",
  preload: false,
});

export const ALL_FONT_VARIABLES = [
  ubuntu.variable,
  playpenSans.variable,
  ubuntuMono.variable,
  pressStart2P.variable,
  alegreya.variable,
  ebGaramond.variable,
].join(" ");
