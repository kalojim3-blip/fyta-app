export type LuffyScreen =
  | "today_due"
  | "today_done"
  | "today_empty"
  | "plants_list"
  | "plant_detail"
  | "plant_edit"
  | "settings"
  | "login_profiles"
  | "login_pin"
  | "wizard_0"
  | "wizard_1"
  | "wizard_2"
  | "wizard_3"
  | "wizard_4"
  | "wizard_5"
  | "wizard_6";

export type LuffyPose = "perch-right" | "perch-left" | "peek-right" | "peek-left";

export type LuffyReactionType =
  | "lick"
  | "scratch"
  | "fart"
  | "poop"
  | "bark"
  | "play";

export const LUFFY_MUTED_KEY = "fyta_luffy_muted";
export const LUFFY_VISIBLE_KEY = "fyta_luffy_visible";

export const LUFFY_SPRITES = {
  idle1: "/luffy/idle-1.webp",
  idle2: "/luffy/idle-2.webp",
  lick: "/luffy/lick.webp",
  scratch: "/luffy/scratch.webp",
  fart: "/luffy/fart.webp",
  poop: "/luffy/poop.webp",
} as const;

export const LUFFY_ALL_SPRITE_URLS: readonly string[] = [
  LUFFY_SPRITES.idle1,
  LUFFY_SPRITES.idle2,
  LUFFY_SPRITES.lick,
  LUFFY_SPRITES.scratch,
  LUFFY_SPRITES.fart,
  LUFFY_SPRITES.poop,
];

export const LUFFY_REACTION_ORDER: readonly LuffyReactionType[] = [
  "lick",
  "scratch",
  "fart",
  "poop",
  "bark",
  "play",
];

export const LUFFY_AUTONOMOUS_ACTIONS: readonly LuffyReactionType[] = [
  "lick",
  "scratch",
  "fart",
  "poop",
  "play",
];

export const LUFFY_SCREEN_HINTS: Record<LuffyScreen, readonly string[]> = {
  today_due: [
    "Αγγίξτε πρώτα το χώμα! Αν έχει υγρασία, πατήστε «Έχει ακόμα υγρασία».",
    "Γουφ! Τα φυτά που διψούν σήμερα είναι έτοιμα για έλεγχο.",
    "Αν ποτίσετε κάποιο φυτό, πατήστε «Ποτίστηκε» για να ανανεωθεί το πρόγραμμα.",
  ],
  today_done: [
    "Μπράβο! Όλα τα φυτά είναι χαρούμενα και φροντισμένα για σήμερα.",
    "Ξεκούραση! Οι επόμενοι έλεγχοι φαίνονται ακριβώς από κάτω.",
    "Εγώ φυλάω τον κήπο μέχρι αύριο στις 09:00!",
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
  ],
  plant_edit: [
    "Αλλάξτε γλάστρα, θέση ή φωτογραφία και το πρόγραμμα προσαρμόζεται αμέσως.",
    "Μην ξεχάσετε να πατήσετε αποθήκευση στο τέλος!",
  ],
  settings: [
    "Εδώ διαλέγετε το αγαπημένο σας θέμα εμφάνισης, email και ήχους μου!",
    "Μπορείτε να φτιάξετε έως 5 ξεχωριστά προφίλ με δικά τους φυτά.",
    "Ενεργοποιήστε τις ειδοποιήσεις για να σας θυμίζω κάθε πρωί στις 09:00.",
  ],
  login_profiles: [
    "Γουφ! Διαλέξτε το προφίλ σας για να μπείτε στον δικό σας κήπο.",
    "Κάθε προφίλ κρατάει ξεχωριστά τα δικά του φυτά και χρώματα!",
  ],
  login_pin: [
    "Βάλτε το 4ψήφιο PIN σας — το φυλάω μυστικό!",
    "Χαίρομαι που σας ξαναβλέπω! Ώρα να δούμε τα φυτά.",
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

export const LUFFY_DEFAULT_POSES: Record<LuffyScreen, LuffyPose> = {
  today_due: "perch-right",
  today_done: "perch-right",
  today_empty: "perch-right",
  plants_list: "peek-left",
  plant_detail: "perch-right",
  plant_edit: "peek-right",
  settings: "perch-right",
  login_profiles: "perch-right",
  login_pin: "peek-right",
  wizard_0: "perch-right",
  wizard_1: "peek-left",
  wizard_2: "perch-right",
  wizard_3: "peek-left",
  wizard_4: "perch-right",
  wizard_5: "peek-left",
  wizard_6: "perch-right",
};

export interface LuffyReactionMeta {
  label: string;
  sprite: string;
  endSprite?: string;
  bubbles: readonly string[];
  badge: string;
  particles: readonly string[];
  animationClass: string;
  durationMs: number;
}

export const LUFFY_REACTIONS: Record<LuffyReactionType, LuffyReactionMeta> = {
  lick: {
    label: "Γλείψιμο πατούσας",
    sprite: LUFFY_SPRITES.lick,
    bubbles: [
      "Σλουρπ! Καθαρίζω το πατουσάκι μου για να είμαι όμορφος!",
      "Μμμμ, σλουρπ! Μυρίζει φρέσκο χώμα και λιχουδιά!",
    ],
    badge: "Σλουρπ!",
    particles: ["👅", "💦"],
    animationClass: "luffy-react-lick",
    durationMs: 2600,
  },
  scratch: {
    label: "Ξύσιμο πίσω από το αυτί",
    sprite: LUFFY_SPRITES.scratch,
    bubbles: [
      "Ξυς-ξυς-ξυς! Αχ, αυτό το σημείο πίσω από το αυτί είναι τέλειο!",
      "Ξυς-ξυς! Με έφαγε λίγο το αυτάκι μου!",
    ],
    badge: "Ξυς-ξυς!",
    particles: ["🐾", "Ξυς!"],
    animationClass: "luffy-react-scratch",
    durationMs: 2800,
  },
  fart: {
    label: "Πονηρό κλάνισμα",
    sprite: LUFFY_SPRITES.fart,
    endSprite: LUFFY_SPRITES.idle2,
    bubbles: [
      "Ούπς! Πρρρτ... Δεν ήμουν εγώ, η γλάστρα έφταιγε!",
      "Χεχε... ξέφυγε ένα μικρό πονηρό συννεφάκι!",
    ],
    badge: "Πρρρτ!",
    particles: ["💨", "Χεχε!"],
    animationClass: "luffy-react-fart",
    durationMs: 2700,
  },
  poop: {
    label: "Κάνει κακά στο χείλος",
    sprite: LUFFY_SPRITES.poop,
    endSprite: LUFFY_SPRITES.idle1,
    bubbles: [
      "Χμμμ... ένα δευτερόλεπτο... ΠΛΟΠ! Φυσικό λίπασμα για τα φυτά!",
      "Ααααχ, ξαλάφρωσα! Τώρα είμαι έτοιμος για βόλτα!",
    ],
    badge: "Κακά! 💩",
    particles: ["💩", "✨"],
    animationClass: "luffy-react-poop",
    durationMs: 3200,
  },
  bark: {
    label: "Χαρούμενο γάβγισμα",
    sprite: LUFFY_SPRITES.idle1,
    endSprite: LUFFY_SPRITES.idle2,
    bubbles: [
      "Γουφ! Γουφ! Γουφ! Είμαι όλος ενθουσιασμός για τον κήπο!",
      "Γουφ-γουφ! Έλα να δούμε ποιο φυτό διψάει!",
    ],
    badge: "Γουφ!",
    particles: ["🐾", "Γουφ!"],
    animationClass: "luffy-react-bark",
    durationMs: 2400,
  },
  play: {
    label: "Παιχνιδιάρικο χάδι & δάγκωμα",
    sprite: LUFFY_SPRITES.idle2,
    endSprite: LUFFY_SPRITES.lick,
    bubbles: [
      "Νιαμ-νιαμ! Τρίβομαι και δαγκώνω παιχνιδιάρικα την κάρτα!",
      "Γιούπι! Θέλω παιχνίδι, χάδια και βόλτα στα φυτά!",
    ],
    badge: "Παιχνίδι!",
    particles: ["💛", "✨"],
    animationClass: "luffy-react-play",
    durationMs: 2600,
  },
};

export function getLuffyHint(screen: LuffyScreen, index = 0): string {
  const hints = LUFFY_SCREEN_HINTS[screen];
  if (!hints || hints.length === 0) {
    return "Γουφ! Είμαι εδώ αν χρειαστείς βοήθεια με τα φυτά.";
  }
  const safeIndex = Math.abs(Math.floor(index)) % hints.length;
  return hints[safeIndex];
}

export function getDefaultLuffyPose(screen: LuffyScreen): LuffyPose {
  return LUFFY_DEFAULT_POSES[screen] ?? "perch-right";
}

export function getNextLuffyReaction(
  last?: LuffyReactionType | null
): LuffyReactionType {
  if (!last) return LUFFY_REACTION_ORDER[0];
  const idx = LUFFY_REACTION_ORDER.indexOf(last);
  if (idx === -1) return LUFFY_REACTION_ORDER[0];
  return LUFFY_REACTION_ORDER[(idx + 1) % LUFFY_REACTION_ORDER.length];
}

export function getNextAutonomousAction(
  last?: LuffyReactionType | null
): LuffyReactionType {
  if (!last) return LUFFY_AUTONOMOUS_ACTIONS[0];
  const idx = LUFFY_AUTONOMOUS_ACTIONS.indexOf(last);
  if (idx === -1) return LUFFY_AUTONOMOUS_ACTIONS[0];
  return LUFFY_AUTONOMOUS_ACTIONS[(idx + 1) % LUFFY_AUTONOMOUS_ACTIONS.length];
}

export function getLuffyReactionMeta(type: LuffyReactionType): LuffyReactionMeta {
  return LUFFY_REACTIONS[type];
}

export function getLuffyReactionBubble(
  type: LuffyReactionType,
  tapCount = 0
): string {
  const meta = LUFFY_REACTIONS[type];
  const safeIndex = Math.abs(Math.floor(tapCount)) % meta.bubbles.length;
  return meta.bubbles[safeIndex];
}
