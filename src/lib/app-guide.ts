import { MAX_PROFILES } from "./types";

export const APP_GUIDE_DISMISSED_PREFIX = "fyta_app_guide_seen_v1";

export type AppGuideIconName =
  | "camera"
  | "droplets"
  | "bell"
  | "stethoscope"
  | "sparkles"
  | "luggage"
  | "palette";

export interface AppGuideFeature {
  id: string;
  icon: AppGuideIconName;
  title: string;
  description: string;
}

export const APP_GUIDE_SETTINGS_HINT =
  "Μπορείς να ξαναδείς αυτόν τον οδηγό όποτε θέλεις από τις Ρυθμίσεις.";

export const APP_GUIDE_FEATURES: readonly AppGuideFeature[] = [
  {
    id: "photo_add",
    icon: "camera",
    title: "Έξυπνη προσθήκη με 1 φωτογραφία",
    description:
      "Αναγνωρίζει το φυτό, τη γλάστρα (ακόμα και 2 φυτά μαζί) και φτιάχνει πρόγραμμα ποτίσματος με νερό & βάθος ελέγχου.",
  },
  {
    id: "today_list",
    icon: "droplets",
    title: "Καθημερινή λίστα «Σήμερα»",
    description:
      "Βλέπεις μόνο ποια φυτά θέλουν έλεγχο σήμερα, με «Ποτίστηκε», «Έχει ακόμα υγρασία», «Ποτίστηκαν όλα», αναίρεση και φίλτρα δωματίου.",
  },
  {
    id: "reminders_weather",
    icon: "bell",
    title: "Ήσυχες ειδοποιήσεις & καιρός",
    description:
      "Ειδοποίηση στο κινητό ή στο email την ώρα που διαλέγεις (μόνο όταν χρειάζεται) και προειδοποίηση καύσωνα/παγωνιάς για το μπαλκόνι.",
  },
  {
    id: "plant_doctor",
    icon: "stethoscope",
    title: "Γιατρός Φυτών με φωτογραφία",
    description:
      "Για κίτρινα φύλλα, μαρασμό ή έντομα: βγάζεις φωτογραφία στην καρτέλα του φυτού και παίρνεις δωρεάν διάγνωση και βήματα διάσωσης.",
  },
  {
    id: "seasonal_care",
    icon: "sparkles",
    title: "Συμβουλές εποχής",
    description:
      "Προσαρμόζεται αυτόματα σε Χειμώνα/Καλοκαίρι και σου θυμίζει διακριτικά πότε θέλει λίπανση ή περιστροφή προς το φως.",
  },
  {
    id: "vacation_guide",
    icon: "luggage",
    title: "Οδηγός Διακοπών",
    description:
      "Φεύγεις ταξίδι; Με 1 πάτημα φτιάχνει έτοιμο μήνυμα ανά ημέρα για όποιον προσέχει τα φυτά σου (Viber, WhatsApp, Messenger, Email).",
  },
  {
    id: "themes_extras",
    icon: "palette",
    title: "Θέματα, μουσική, Luffy & φίλοι",
    description:
      `6 θέματα εμφάνισης (τα 3 με μουσική), προαιρετικό σκυλάκι Luffy και πρόσκληση φίλων (έως ${MAX_PROFILES} ξεχωριστά προφίλ).`,
  },
];

export function getAppGuideDismissedKey(profileId?: string | null): string {
  const trimmed = typeof profileId === "string" ? profileId.trim() : "";
  return trimmed
    ? `${APP_GUIDE_DISMISSED_PREFIX}:${trimmed}`
    : APP_GUIDE_DISMISSED_PREFIX;
}
