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

export type LuffyReactionType = "bark" | "rub" | "happy" | "bite";

export const LUFFY_MUTED_KEY = "fyta_luffy_muted";
export const LUFFY_VISIBLE_KEY = "fyta_luffy_visible";

export const LUFFY_REACTION_ORDER: readonly LuffyReactionType[] = [
  "bark",
  "rub",
  "happy",
  "bite",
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
  bubbles: readonly string[];
  badge: string;
  particles: readonly string[];
  animationClass: string;
  durationMs: number;
}

export const LUFFY_REACTIONS: Record<LuffyReactionType, LuffyReactionMeta> = {
  bark: {
    label: "Χαρούμενο γάβγισμα",
    bubbles: [
      "Γουφ! Γουφ! Είμαι έτοιμος για τα φυτά!",
      "Γουφ! Έλα να ελέγξουμε το χώμα!",
    ],
    badge: "Γουφ!",
    particles: ["🐾", "Γουφ!"],
    animationClass: "luffy-react-bark",
    durationMs: 1200,
  },
  rub: {
    label: "Τρίψιμο πάνω στην κάρτα",
    bubbles: [
      "Μου αρέσουν τα χάδια... χουχουλιάζω στην κάρτα!",
      "Χιχι! Τρίβομαι πάνω στο κουτί για παρέα!",
    ],
    badge: "Χάδι!",
    particles: ["💛", "💕"],
    animationClass: "luffy-react-rub",
    durationMs: 1350,
  },
  happy: {
    label: "Χαμόγελο και ενθουσιασμός",
    bubbles: [
      "Γιούπι! Ο κήπος μας γίνεται φανταστικός!",
      "Χοροπηδάω από χαρά για τα φυτά μας!",
    ],
    badge: "Γιούπι!",
    particles: ["✨", "🌟"],
    animationClass: "luffy-react-happy",
    durationMs: 1300,
  },
  bite: {
    label: "Χαριτωμένο δάγκωμα",
    bubbles: [
      "Νιαμ! Δαγκώνω λίγο την άκρη της κάρτας!",
      "Γκρρ-νιαμ! Παιχνιδιάρικο δάγκωμα!",
    ],
    badge: "Νιαμ!",
    particles: ["Νιαμ!", "🐾"],
    animationClass: "luffy-react-bite",
    durationMs: 1250,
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
