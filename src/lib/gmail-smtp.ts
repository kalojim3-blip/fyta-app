import crypto from "crypto";
import net from "net";
import tls from "tls";

export interface GmailConfig {
  user: string;
  appPassword: string;
}

export function cleanGmailAppPassword(raw: string): string {
  return raw.replace(/\s+/g, "").trim();
}

export function getGmailConfig(): GmailConfig | null {
  const user = process.env.GMAIL_USER?.trim() || "";
  const appPassword = cleanGmailAppPassword(process.env.GMAIL_APP_PASSWORD || "");
  if (!user || !appPassword || !user.includes("@")) {
    return null;
  }
  return { user, appPassword };
}

export function isGmailConfigured(): boolean {
  return getGmailConfig() !== null;
}

export function encodeMimeHeader(value: string): string {
  // Αν περιέχει μόνο ασφαλές ASCII χωρίς ελέγχους, επιστρέφεται αυτούσιο
  if (/^[\x20-\x7E]*$/.test(value)) {
    return value;
  }
  const encoded = Buffer.from(value, "utf8").toString("base64");
  return `=?UTF-8?B?${encoded}?=`;
}

function wrapBase64(text: string): string {
  const b64 = Buffer.from(text, "utf8").toString("base64");
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    lines.push(b64.slice(i, i + 76));
  }
  return lines.join("\r\n");
}

function dotStuffSmtpBody(raw: string): string {
  return raw
    .replace(/\r?\n/g, "\r\n")
    .split("\r\n")
    .map((line) => (line.startsWith(".") ? `.${line}` : line))
    .join("\r\n");
}

export function buildMimeMessage(params: {
  fromName: string;
  fromEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}): { messageId: string; raw: string } {
  const boundary = `fyta_${crypto.randomBytes(12).toString("hex")}`;
  const domain = params.fromEmail.split("@")[1] || "gmail.com";
  const messageId = `<${crypto.randomUUID()}@${domain}>`;
  const fromHeader = `${encodeMimeHeader(params.fromName)} <${params.fromEmail}>`;

  const lines = [
    `From: ${fromHeader}`,
    `To: <${params.to}>`,
    `Subject: ${encodeMimeHeader(params.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${messageId}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ``,
    `--${boundary}`,
    `Content-Type: text/plain; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapBase64(params.text),
    ``,
    `--${boundary}`,
    `Content-Type: text/html; charset="UTF-8"`,
    `Content-Transfer-Encoding: base64`,
    ``,
    wrapBase64(params.html),
    ``,
    `--${boundary}--`,
    ``,
  ];

  return {
    messageId,
    raw: lines.join("\r\n"),
  };
}

interface SmtpResponse {
  code: number;
  text: string;
}

class SmtpSocketSession {
  private socket: net.Socket;
  private buffer = "";
  private pendingLines: string[] = [];
  private waiter: {
    resolve: (res: SmtpResponse) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  } | null = null;
  private closedError: Error | null = null;

  constructor(socket: net.Socket) {
    this.socket = socket;

    socket.on("data", (chunk: Buffer) => {
      this.buffer += chunk.toString("utf8");
      this.drainBuffer();
    });

    socket.on("error", (err: Error) => {
      this.failWaiter(err);
    });

    socket.on("close", () => {
      this.failWaiter(new Error("Η σύνδεση με τον διακομιστή email έκλεισε πρόωρα."));
    });
  }

  private failWaiter(err: Error) {
    if (!this.closedError) {
      this.closedError = err;
    }
    if (this.waiter) {
      const w = this.waiter;
      this.waiter = null;
      clearTimeout(w.timer);
      w.reject(err);
    }
  }

  private drainBuffer() {
    while (true) {
      const idx = this.buffer.indexOf("\n");
      if (idx === -1) break;
      const line = this.buffer.slice(0, idx).replace(/\r$/, "");
      this.buffer = this.buffer.slice(idx + 1);

      if (!line) continue;
      this.pendingLines.push(line);

      // Η απάντηση SMTP τελειώνει όταν οι χαρακτήρες είναι 3 ψηφία + κενό
      if (/^\d{3} /.test(line) && this.waiter) {
        const lines = this.pendingLines.splice(0, this.pendingLines.length);
        const last = lines[lines.length - 1];
        const code = Number(last.slice(0, 3));
        const w = this.waiter;
        this.waiter = null;
        clearTimeout(w.timer);
        w.resolve({ code, text: lines.join("\n") });
      }
    }
  }

  private tryResolveFromBufferedLines(): SmtpResponse | null {
    for (let i = 0; i < this.pendingLines.length; i += 1) {
      const line = this.pendingLines[i];
      if (/^\d{3} /.test(line)) {
        const lines = this.pendingLines.splice(0, i + 1);
        return {
          code: Number(line.slice(0, 3)),
          text: lines.join("\n"),
        };
      }
    }
    return null;
  }

  readResponse(timeoutMs: number = 12_000): Promise<SmtpResponse> {
    const immediate = this.tryResolveFromBufferedLines();
    if (immediate) {
      return Promise.resolve(immediate);
    }
    if (this.closedError) {
      return Promise.reject(this.closedError);
    }

    return new Promise<SmtpResponse>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiter) {
          this.waiter = null;
          reject(new Error("Χρονικό όριο σύνδεσης με το Gmail."));
        }
      }, timeoutMs);

      this.waiter = { resolve, reject, timer };
    });
  }

  async sendCommand(command: string, expectedCodes: number[]): Promise<SmtpResponse> {
    this.socket.write(`${command}\r\n`);
    const res = await this.readResponse();
    if (!expectedCodes.includes(res.code)) {
      throw new Error(`SMTP ${res.code}: ${res.text}`);
    }
    return res;
  }

  async sendDataBody(rawMime: string): Promise<SmtpResponse> {
    const stuffed = dotStuffSmtpBody(rawMime);
    this.socket.write(`${stuffed}\r\n.\r\n`);
    const res = await this.readResponse(15_000);
    if (res.code !== 250) {
      throw new Error(`SMTP ${res.code}: ${res.text}`);
    }
    return res;
  }

  close() {
    try {
      this.socket.end();
    } catch {
      // Αγνοούμε σφάλμα κλεισίματος
    }
    setTimeout(() => {
      if (!this.socket.destroyed) {
        this.socket.destroy();
      }
    }, 200);
  }
}

export async function sendMailViaSmtp(params: {
  host?: string;
  port?: number;
  secure?: boolean;
  user: string;
  appPassword: string;
  fromName?: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const host = params.host || "smtp.gmail.com";
  const port = params.port ?? 465;
  const secure = params.secure ?? true;
  const cleanPass = cleanGmailAppPassword(params.appPassword);

  let socket: net.Socket;
  try {
    socket = await new Promise<net.Socket>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("Αδυναμία σύνδεσης στον διακομιστή Gmail."));
      }, 10_000);

      const sock = secure
        ? tls.connect({ host, port, servername: host }, () => {
            clearTimeout(timer);
            resolve(sock);
          })
        : net.connect({ host, port }, () => {
            clearTimeout(timer);
            resolve(sock);
          });

      sock.once("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Προέκυψε σφάλμα σύνδεσης με το Gmail.",
    };
  }

  const session = new SmtpSocketSession(socket);

  try {
    const greeting = await session.readResponse();
    if (greeting.code !== 220) {
      throw new Error(`Αναπάντητος διακομιστής Gmail (${greeting.code}).`);
    }

    await session.sendCommand("EHLO fyta-app.local", [250]);
    await session.sendCommand("AUTH LOGIN", [334]);
    await session.sendCommand(
      Buffer.from(params.user, "utf8").toString("base64"),
      [334]
    );
    await session.sendCommand(
      Buffer.from(cleanPass, "utf8").toString("base64"),
      [235]
    );
    await session.sendCommand(`MAIL FROM:<${params.user}>`, [250]);
    await session.sendCommand(`RCPT TO:<${params.to}>`, [250, 251]);
    await session.sendCommand("DATA", [354]);

    const mime = buildMimeMessage({
      fromName: params.fromName || "Τα Φυτά μου",
      fromEmail: params.user,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    await session.sendDataBody(mime.raw);

    try {
      await session.sendCommand("QUIT", [221, 250]);
    } catch {
      // Το email έχει ήδη γίνει αποδεκτό με 250
    }

    return { ok: true, id: mime.messageId };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "";
    if (rawMsg.includes("535") || rawMsg.includes("Username and Password")) {
      return {
        ok: false,
        error:
          "Λάθος στοιχεία Gmail. Ελέγξτε τον 16ψήφιο Κωδικό Εφαρμογής (App Password).",
      };
    }
    return {
      ok: false,
      error: rawMsg || "Αποτυχία αποστολής email μέσω Gmail.",
    };
  } finally {
    session.close();
  }
}

export async function sendViaGmailSmtp(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ ok: boolean; id?: string; error?: string }> {
  const cfg = getGmailConfig();
  if (!cfg) {
    return { ok: false, error: "Λείπει η ρύθμιση Gmail (GMAIL_USER / GMAIL_APP_PASSWORD)." };
  }

  return sendMailViaSmtp({
    user: cfg.user,
    appPassword: cfg.appPassword,
    to: params.to,
    subject: params.subject,
    html: params.html,
    text: params.text,
  });
}
