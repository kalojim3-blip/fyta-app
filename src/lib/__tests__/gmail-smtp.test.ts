import net from "net";
import { describe, expect, it } from "vitest";
import {
  buildMimeMessage,
  cleanGmailAppPassword,
  encodeMimeHeader,
  sendMailViaSmtp,
} from "../gmail-smtp";

function startMockSmtpServer(options: { failAuth?: boolean } = {}): Promise<{
  port: number;
  received: string[];
  close: () => Promise<void>;
}> {
  return new Promise((resolve) => {
    const received: string[] = [];
    const server = net.createServer((socket) => {
      let inDataMode = false;
      let dataBuffer = "";
      let authStep = 0;
      let lineBuf = "";

      socket.write("220 mock.smtp.local ESMTP ready\r\n");

      socket.on("data", (chunk) => {
        lineBuf += chunk.toString("utf8");

        if (inDataMode) {
          const endIdx = lineBuf.indexOf("\r\n.\r\n");
          if (endIdx !== -1) {
            dataBuffer += lineBuf.slice(0, endIdx);
            received.push(dataBuffer);
            lineBuf = lineBuf.slice(endIdx + 5);
            inDataMode = false;
            dataBuffer = "";
            socket.write("250 2.0.0 OK queued\r\n");
          } else {
            return;
          }
        }

        while (!inDataMode) {
          const nl = lineBuf.indexOf("\r\n");
          if (nl === -1) break;
          const line = lineBuf.slice(0, nl);
          lineBuf = lineBuf.slice(nl + 2);
          const upper = line.toUpperCase();

          if (upper.startsWith("EHLO")) {
            socket.write("250-mock.smtp.local Hello\r\n250 AUTH LOGIN\r\n");
          } else if (upper === "AUTH LOGIN") {
            authStep = 1;
            socket.write("334 VXNlcm5hbWU6\r\n");
          } else if (authStep === 1) {
            authStep = 2;
            socket.write("334 UGFzc3dvcmQ6\r\n");
          } else if (authStep === 2) {
            authStep = 0;
            if (options.failAuth) {
              socket.write("535-5.7.8 Username and Password not accepted.\r\n535 5.7.8 Invalid\r\n");
            } else {
              socket.write("235 2.7.0 Accepted\r\n");
            }
          } else if (upper.startsWith("MAIL FROM:")) {
            socket.write("250 2.1.0 OK\r\n");
          } else if (upper.startsWith("RCPT TO:")) {
            socket.write("250 2.1.5 OK\r\n");
          } else if (upper === "DATA") {
            inDataMode = true;
            socket.write("354 Go ahead\r\n");
            if (lineBuf.includes("\r\n.\r\n")) {
              const endIdx = lineBuf.indexOf("\r\n.\r\n");
              received.push(lineBuf.slice(0, endIdx));
              lineBuf = lineBuf.slice(endIdx + 5);
              inDataMode = false;
              socket.write("250 2.0.0 OK queued\r\n");
            }
          } else if (upper === "QUIT") {
            socket.write("221 2.0.0 Bye\r\n");
            socket.end();
          } else {
            socket.write("250 OK\r\n");
          }
        }
      });
    });

    server.listen(0, "127.0.0.1", () => {
      const addr = server.address() as net.AddressInfo;
      resolve({
        port: addr.port,
        received,
        close: () =>
          new Promise<void>((res) => {
            server.close(() => res());
          }),
      });
    });
  });
}

describe("gmail-smtp helpers & protocol", () => {
  it("cleans spaces from Gmail App Passwords", () => {
    expect(cleanGmailAppPassword("abcd efgh ijkl mnop")).toBe("abcdefghijklmnop");
    expect(cleanGmailAppPassword("  wxyz  1234  ")).toBe("wxyz1234");
  });

  it("encodes Greek headers and builds multipart UTF-8 MIME message", () => {
    expect(encodeMimeHeader("Simple ASCII")).toBe("Simple ASCII");
    expect(encodeMimeHeader("Τα Φυτά μου")).toMatch(/^=\?UTF-8\?B\?.*\?=$/);

    const mime = buildMimeMessage({
      fromName: "Τα Φυτά μου",
      fromEmail: "sender@gmail.com",
      to: "friend@example.com",
      subject: "1 φυτό για έλεγχο σήμερα",
      text: "Καλημέρα, Μαρία!",
      html: "<p>Καλημέρα, Μαρία!</p>",
    });

    expect(mime.messageId).toContain("@gmail.com>");
    expect(mime.raw).toContain("Content-Type: multipart/alternative");
    expect(mime.raw).toContain("Content-Transfer-Encoding: base64");
    expect(mime.raw).toContain(Buffer.from("Καλημέρα, Μαρία!", "utf8").toString("base64"));
  });

  it("sends email over SMTP and handles auth failure cleanly", async () => {
    const okServer = await startMockSmtpServer();
    try {
      const res = await sendMailViaSmtp({
        host: "127.0.0.1",
        port: okServer.port,
        secure: false,
        user: "sender@gmail.com",
        appPassword: "abcd efgh ijkl mnop",
        to: "recipient@example.com",
        subject: "Δοκιμή φυτών",
        text: "Πότισμα σήμερα",
        html: "<p>Πότισμα σήμερα</p>",
      });

      expect(res.ok).toBe(true);
      expect(res.id).toBeTruthy();
      expect(okServer.received).toHaveLength(1);
      expect(okServer.received[0]).toContain("To: <recipient@example.com>");
    } finally {
      await okServer.close();
    }

    const badServer = await startMockSmtpServer({ failAuth: true });
    try {
      const failRes = await sendMailViaSmtp({
        host: "127.0.0.1",
        port: badServer.port,
        secure: false,
        user: "sender@gmail.com",
        appPassword: "wrongpassword",
        to: "recipient@example.com",
        subject: "Δοκιμή",
        text: "Test",
        html: "<p>Test</p>",
      });

      expect(failRes.ok).toBe(false);
      expect(failRes.error).toContain("Κωδικό Εφαρμογής");
    } finally {
      await badServer.close();
    }
  });
});
