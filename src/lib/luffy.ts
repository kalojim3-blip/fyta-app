import { MAX_PROFILES } from "./types";

export type LuffyScreen =
  | "today_due"
  | "today_done"
  | "today_empty"
  | "plants_list"
  | "plant_detail"
  | "plant_edit"
  | "vacation"
  | "settings"
  | "invite"
  | "login_profiles"
  | "login_pin"
  | "register_wizard"
  | "wizard_0"
  | "wizard_1"
  | "wizard_2"
  | "wizard_3"
  | "wizard_4"
  | "wizard_5"
  | "wizard_6";

export type LuffyActionType =
  | "sniff"
  | "lick"
  | "scratch"
  | "fart"
  | "poop"
  | "bark";

export type LuffyReactionType = LuffyActionType;

export const LUFFY_MUTED_KEY = "fyta_luffy_muted";
export const LUFFY_VISIBLE_KEY = "fyta_luffy_visible";
export const DEFAULT_LUFFY_VISIBLE = false;

export function resolveStoredLuffyVisibility(
  storedValue: string | null | undefined
): boolean {
  return storedValue === "1";
}

export const LUFFY_AWAY_MIN_MS = 3000;
export const LUFFY_AWAY_MAX_MS = 4800;

export const LUFFY_REACTION_ORDER: readonly LuffyActionType[] = [
  "sniff",
  "lick",
  "scratch",
  "fart",
  "poop",
  "bark",
];

export const LUFFY_SCREEN_HINTS: Record<LuffyScreen, readonly string[]> = {
  today_due: [
    "Αγγίξτε πρώτα το χώμα! Αν έχει υγρασία, πατήστε «Έχει ακόμα υγρασία».",
    "Γουφ! Τα φυτά που διψούν σήμερα είναι έτοιμα για έλεγχο.",
    "Αν ποτίσετε κάποιο φυτό, πατήστε «Ποτίστηκε» για να ανανεωθεί το πρόγραμμα.",
    "Μια μισή στροφή στη γλάστρα βοηθά το φυτό να μεγαλώνει ίσια προς το φως!",
  ],
  today_done: [
    "Μπράβο! Όλα τα φυτά είναι χαρούμενα και φροντισμένα για σήμερα.",
    "Ξεκούραση! Οι επόμενοι έλεγχοι φαίνονται ακριβώς από κάτω.",
    "Εγώ φυλάω τον κήπο μέχρι τον επόμενο καθημερινό έλεγχο!",
  ],
  today_empty: [
    "Πατήστε «Προσθήκη πρώτου φυτού» και πάμε να γεμίσουμε τον κήπο!",
    "Με μια φωτογραφία, αναγνωρίζω αμέσως το φυτό και τη γλάστρα.",
  ],
  plants_list: [
    "Πατήστε σε οποιοδήποτε φυτό για να δείτε οδηγίες και ιστορικό.",
    "Ψάξτε με το όνομα ή φιλτράρετε ανάμεσα σε εσωτερικό χώρο και μπαλκόνι.",
  ],
  plant_detail: [
    "Εδώ βλέπετε ακριβώς σε πόσο βάθος να ελέγξετε το χώμα.",
    "Αν άλλαξε εποχή ή μέγεθος, δοκιμάστε τον «Επανυπολογισμό φροντίδας».",
    "Κρατάω σημειωμένα τα τελευταία 5 ποτίσματα αυτού του φυτού!",
    "Αν δείτε κίτρινα φύλλα ή κάτι περίεργο, πατήστε «Τι έπαθε το φυτό μου;» για γρήγορο έλεγχο!",
  ],
  plant_edit: [
    "Αλλάξτε γλάστρα, θέση ή φωτογραφία και το πρόγραμμα προσαρμόζεται αμέσως.",
    "Μην ξεχάσετε να πατήσετε αποθήκευση στο τέλος!",
  ],
  vacation: [
    "Φεύγετε ταξίδι; Διαλέξτε πόσες μέρες θα λείψετε και φτιάξτε έτοιμο μήνυμα σε 1 δευτερόλεπτο!",
    "Μπορείτε να στείλετε τις οδηγίες κατευθείαν σε Viber, WhatsApp, Messenger ή Email.",
    "Εγώ θα σας περιμένω εδώ να προσέχω τον κήπο μέχρι να γυρίσετε!",
  ],
  settings: [
    "Εδώ διαλέγετε το αγαπημένο σας θέμα εμφάνισης, email και ήχους μου!",
    `Μπορείτε να φτιάξετε έως ${MAX_PROFILES} ξεχωριστά προφίλ με δικά τους φυτά.`,
    "Ενεργοποιήστε τις ειδοποιήσεις και διαλέξτε όποια ώρα σας βολεύει κάθε μέρα.",
    "Θέλετε παρέα στον κήπο; Πατήστε «Προσκάλεσε έναν φίλο» πάνω-πάνω στις Ρυθμίσεις!",
  ],
  invite: [
    "Γουφ! Καλώς ήρθες στο FytaApp! Σε περιμένω μέσα στον κήπο!",
    "Με λίγα απλά βήματα θα έχεις το δικό σου προφίλ και υπενθυμίσεις για κάθε φυτό!",
    "Πάμε να γνωρίσουμε τα φυτά σου — είμαι ο Luffy, ο βοηθός του κήπου!",
  ],
  login_profiles: [
    "Γουφ! Διαλέξτε το προφίλ σας ή πατήστε «Νέος χρήστης» για να φτιάξετε δικό σας!",
    "Κάθε προφίλ κρατάει ξεχωριστά τα δικά του φυτά, avatar, PIN και θέμα!",
  ],
  login_pin: [
    "Βάλτε το 4ψήφιο PIN σας — το φυλάω μυστικό!",
    "Χαίρομαι που σας ξαναβλέπω! Ώρα να δούμε τα φυτά.",
  ],
  register_wizard: [
    "Καλώς ήρθες! Με λίγα εύκολα βήματα φτιάχνουμε τον δικό σου κήπο.",
    "Διάλεξε το avatar και το θέμα που σου αρέσει — μπορείς να τα αλλάζεις όποτε θέλεις!",
    "Είμαι ο Luffy και θα σου κρατάω συντροφιά σε κάθε οθόνη!",
  ],
  wizard_0: [
    "Βάλτε και τη γλάστρα μέσα στη φωτογραφία για ακόμα καλύτερη εκτίμηση!",
    "Αν δεν έχετε φωτογραφία τώρα, συνεχίστε εύκολα και χωρίς αυτή.",
  ],
  wizard_1: [
    "Κοιτάξτε τις μικρές εικόνες δίπλα στα ονόματα για να σιγουρευτείτε!",
    "Αν είναι άλλο είδος, γράψτε το ελεύθερα από κάτω.",
  ],
  wizard_2: [
    "Το μέγεθος της γλάστρας καθορίζει πόσο νερό και πόσο βαθύ έλεγχο θέλει.",
    "Επιλέξτε τη διάμετρο που ταιριάζει πιο πολύ στη γλάστρα σας.",
  ],
  wizard_3: [
    "Οι πήλινες γλάστρες αναπνέουν και στεγνώνουν πιο γρήγορα από τις πλαστικές!",
    "Διαλέξτε το υλικό για να υπολογίσω σωστά τις ημέρες.",
  ],
  wizard_4: [
    "Αν η γλάστρα δεν έχει τρύπες, δίνουμε λιγότερο νερό για να προστατεύσουμε τις ρίζες.",
    "Πάντα αδειάζουμε το νερό που μένει στο πιατάκι!",
  ],
  wizard_5: [
    "Στο μπαλκόνι το φυτό έχει περισσότερο αέρα και φως, οπότε διψάει πιο συχνά.",
    "Διαλέξτε πού μένει συνήθως αυτό το φυτό.",
  ],
  wizard_6: [
    "Έτοιμο το εξατομικευμένο πρόγραμμα! Μπορείτε να πατήσετε όποιο στοιχείο θέλετε για διόρθωση.",
    "Πατήστε «Αποθήκευση φυτού» και το βάζουμε αμέσως στον κήπο σας!",
  ],
};

export interface LuffyReactionMeta {
  label: string;
  bubbles: readonly string[];
  badge: string;
  particles: readonly string[];
  durationMs: number;
}

export const LUFFY_REACTIONS: Record<LuffyActionType, LuffyReactionMeta> = {
  sniff: {
    label: "Μυρίζει γύρω-γύρω",
    bubbles: [
      "Σνιφ-σνιφ! Κάποιο φυτό έχει φρέσκο βρεγμένο χώμα εδώ κοντά!",
      "Σνιφ-σνιφ! Εξερευνώ την οθόνη να δω τι γίνεται!",
    ],
    badge: "Σνιφ-σνιφ!",
    particles: ["👃", "✨"],
    durationMs: 2800,
  },
  lick: {
    label: "Γλείψιμο πατούσας",
    bubbles: [
      "Σλουρπ! Καθαρίζω το πατουσάκι μου για να είμαι όμορφος!",
      "Μμμμ, σλουρπ! Γλείφω την πατούσα μου σαν καλό σκυλάκι!",
    ],
    badge: "Σλουρπ!",
    particles: ["👅", "💦"],
    durationMs: 3000,
  },
  scratch: {
    label: "Ξύσιμο πίσω από το αυτί",
    bubbles: [
      "Ξυς-ξυς-ξυς! Αχ, αυτό το σημείο πίσω από το αυτί είναι τέλειο!",
      "Ξυς-ξυς! Με έφαγε λίγο το αυτάκι μου!",
    ],
    badge: "Ξυς-ξυς!",
    particles: ["🐾", "Ξυς!"],
    durationMs: 3200,
  },
  fart: {
    label: "Πονηρό κλάνισμα",
    bubbles: [
      "Ούπς! Πρρρτ... Δεν ήμουν εγώ, η γλάστρα έφταιγε!",
      "Χεχε... ξέφυγε ένα μικρό πονηρό συννεφάκι!",
    ],
    badge: "Πρρρτ!",
    particles: ["💨", "Χεχε!"],
    durationMs: 3000,
  },
  poop: {
    label: "Κάνει κακά & τινάζει τα πόδια",
    bubbles: [
      "Χμμμ... ένα δευτερόλεπτο... ΠΛΟΠ! Φυσικό λίπασμα για τα φυτά!",
      "Ααααχ, ξαλάφρωσα! Τινάζω τα ποδαράκια μου και φεύγω!",
    ],
    badge: "Κακά! 💩",
    particles: ["💩", "✨"],
    durationMs: 4200,
  },
  bark: {
    label: "Χαρούμενο γάβγισμα",
    bubbles: [
      "Γουφ! Γουφ! Γουφ! Είμαι όλος ενθουσιασμός για τον κήπο!",
      "Γουφ-γουφ! Έλα να δούμε ποιο φυτό διψάει!",
    ],
    badge: "Γουφ!",
    particles: ["🐾", "Γουφ!"],
    durationMs: 2500,
  },
};

export function inferLuffyScreenFromPath(pathname: string): LuffyScreen {
  if (!pathname || pathname === "/") return "today_due";
  if (pathname === "/plants") return "plants_list";
  if (pathname === "/plants/new") return "wizard_0";
  if (pathname.startsWith("/plants/") && pathname.endsWith("/edit")) {
    return "plant_edit";
  }
  if (pathname.startsWith("/plants/")) return "plant_detail";
  if (pathname === "/vacation") return "vacation";
  if (pathname === "/settings") return "settings";
  if (pathname === "/invite" || pathname.startsWith("/invite/")) return "invite";
  return "today_due";
}

export function getLuffyHint(screen: LuffyScreen, index = 0): string {
  const hints = LUFFY_SCREEN_HINTS[screen];
  if (!hints || hints.length === 0) {
    return "Γουφ! Είμαι εδώ αν χρειαστείς βοήθεια με τα φυτά.";
  }
  const safeIndex = Math.abs(Math.floor(index)) % hints.length;
  return hints[safeIndex];
}

export function getNextLuffyReaction(
  last?: LuffyActionType | null
): LuffyActionType {
  if (!last) return LUFFY_REACTION_ORDER[0];
  const idx = LUFFY_REACTION_ORDER.indexOf(last);
  if (idx === -1) return LUFFY_REACTION_ORDER[0];
  return LUFFY_REACTION_ORDER[(idx + 1) % LUFFY_REACTION_ORDER.length];
}

export function getLuffyReactionMeta(type: LuffyActionType): LuffyReactionMeta {
  return LUFFY_REACTIONS[type];
}

export function getLuffyReactionBubble(
  type: LuffyActionType,
  tapCount = 0
): string {
  const meta = LUFFY_REACTIONS[type];
  const safeIndex = Math.abs(Math.floor(tapCount)) % meta.bubbles.length;
  return meta.bubbles[safeIndex];
}

export function getLuffyDismissScopeKey(
  pathname: string,
  activeScreen: LuffyScreen
): string {
  const trimmed = (pathname || "/").trim();
  const normalizedPath =
    trimmed.length > 1 ? trimmed.replace(/\/+$/, "") || "/" : trimmed || "/";

  if (activeScreen === "login_profiles" || activeScreen === "login_pin") {
    return `${normalizedPath}::login`;
  }
  if (activeScreen === "register_wizard") {
    return `${normalizedPath}::register`;
  }
  return normalizedPath;
}

export function isLuffyTemporarilyHidden(
  dismissedScope: string | null,
  currentScope: string
): boolean {
  return Boolean(dismissedScope && dismissedScope === currentScope);
}
