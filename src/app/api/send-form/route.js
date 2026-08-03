// src/app/api/send-form/route.js
import { NextResponse } from "next/server";
import busboy from "busboy";
import { sendFormEmail } from "@/lib/sendForm";

export async function POST(req) {
  try {
    console.log("1. POST request received");

    const formData = await parseMultipart(req);
    console.log("2. Multipart parsed");

    console.log("Fields:", Object.keys(formData));
    console.log("Attachments:", formData.attachments?.length || 0);

    if (!formData.metadata) {
      throw new Error("metadata field is missing");
    }

    const metadata = JSON.parse(formData.metadata);
    console.log("3. Metadata parsed");

    console.log("4. Sending email...");

    const info = await sendFormEmail({
      metadata,
      attachments: formData.attachments,
    });

    console.log("5. Email sent");

    return NextResponse.json({
      success: true,
      messageId: info.messageId,
    });
  } catch (e) {
    console.error("❌ Upload failed:", e);

    return NextResponse.json(
      {
        success: false,
        error: e.message,
        stack: e.stack,
        name: e.name,
      },
      { status: 500 }
    );
  }
}

function parseMultipart(req) {
  return new Promise((resolve, reject) => {
    try {
      console.log("Parsing multipart...");

      if (!req.body) {
        return reject(new Error("Request body is empty"));
      }

      const headers = Object.fromEntries(req.headers);

      console.log("Content-Type:", headers["content-type"]);

      const bb = busboy({ headers });

      const fields = {};
      const attachments = [];

      bb.on("file", (fieldname, file, info) => {
        console.log(`Receiving file: ${info.filename}`);

        const chunks = [];

        file.on("data", (chunk) => chunks.push(chunk));

        file.on("end", () => {
          attachments.push({
            filename: info.filename,
            content: Buffer.concat(chunks),
            contentType: info.mimeType,
          });

          console.log(`Finished file: ${info.filename}`);
        });
      });

      bb.on("field", (fieldname, value) => {
        console.log(`Field: ${fieldname}`);
        fields[fieldname] = value;
      });

      bb.on("finish", () => {
        console.log("Busboy finished");

        resolve({
          ...fields,
          attachments,
        });
      });

      bb.on("error", (err) => {
        console.error("Busboy error:", err);
        reject(err);
      });

      const reader = req.body.getReader();

      (async () => {
        try {
          while (true) {
            const { done, value } = await reader.read();

            if (done) break;

            bb.write(value);
          }

          bb.end();
        } catch (err) {
          reject(err);
        }
      })();
    } catch (err) {
      reject(err);
    }
  });
}