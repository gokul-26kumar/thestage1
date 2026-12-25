import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import { EVENT_DETAILS } from "@/lib/constants";
import type { ParticipantRecord } from "@/lib/types";

interface CachedPassAssets {
  antonFont: ArrayBuffer;
  poppinsBold: ArrayBuffer;
  poppinsMedium: ArrayBuffer;
  templateDataUri: string;
}

let cachedPassAssets: CachedPassAssets | null = null;

function toArrayBuffer(buf: Buffer): ArrayBuffer {
  const ab = new ArrayBuffer(buf.byteLength);
  new Uint8Array(ab).set(buf);
  return ab;
}

function loadPassAssets(): CachedPassAssets {
  if (cachedPassAssets) return cachedPassAssets;

  const root = process.cwd();
  const fontDir = path.join(root, "src", "lib", "race-pass", "fonts");
  const templatePath = path.join(root, "public", "images", "race-pass-template.jpg");

  const antonFont = toArrayBuffer(fs.readFileSync(path.join(fontDir, "Anton-Regular.ttf")));
  const poppinsBold = toArrayBuffer(fs.readFileSync(path.join(fontDir, "Poppins-Bold.ttf")));
  const poppinsMedium = toArrayBuffer(fs.readFileSync(path.join(fontDir, "Poppins-Medium.ttf")));
  const templateBuf = fs.readFileSync(templatePath);

  cachedPassAssets = {
    antonFont,
    poppinsBold,
    poppinsMedium,
    templateDataUri: `data:image/jpeg;base64,${templateBuf.toString("base64")}`,
  };
  return cachedPassAssets;
}

export async function renderRacePassPngBuffer(
  participant: ParticipantRecord
): Promise<Buffer> {
  const assets = loadPassAssets();
  const participantName = participant.full_name.trim().toUpperCase();
  const categoryShort = participant.package === "10k" ? "10 KM" : "5 KM";
  const categoryFull = participant.package === "10k" ? "10 KM FITNESS RUN" : "5 KM FITNESS RUN";
  const nameBottomFontSize =
    participantName.length > 24 ? 21 : participantName.length > 16 ? 25 : 29;
  const nameHeroFontSize =
    participantName.length > 24 ? 34 : participantName.length > 16 ? 40 : 46;

  // Render at crisp 1536 x 1023 (1.5x exact aspect ratio of 1024 x 682 template)
  // Coordinates scale 1.5x cleanly onto the uploaded template slots:
  // Divider bar ends at y = 296*1.5 = 444
  // Bottom person slot: x = 232*1.5 (348) to x = 520*1.5 (780), y = 516*1.5 (774)..584*1.5 (876)
  // Bottom shoe slot: x = 674*1.5 (1011) to x = 960*1.5 (1440), y = 516*1.5 (774)..584*1.5 (876)
  const element = (
    <div
      style={{
        display: "flex",
        width: "1536px",
        height: "1023px",
        position: "relative",
        backgroundColor: "#FFFFFF",
        fontFamily: "Poppins",
      }}
    >
      {/* Official Uploaded Race Pass Template Background */}
      <img
        src={assets.templateDataUri}
        width={1536}
        height={1023}
        alt="Run For A Healthier Bengaluru Pass Template"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "1536px",
          height: "1023px",
          objectFit: "cover",
        }}
      />

      {/* Top Corner Brand & Pass Badge Overlay in Header Corners */}
      <div
        style={{
          position: "absolute",
          top: "26px",
          right: "42px",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
        }}
      >
        <div
          style={{
            display: "flex",
            backgroundColor: "#0C2D48",
            color: "#FFFFFF",
            fontSize: "17px",
            fontWeight: 700,
            letterSpacing: "0.14em",
            padding: "10px 22px",
            borderRadius: "999px",
            border: "2px solid #38BDF8",
          }}
        >
          THE STAGE 1 • OFFICIAL RUNNER PASS
        </div>
      </div>

      {/* Main White Body Area (y: 458 .. 756) */}
      <div
        style={{
          position: "absolute",
          top: "458px",
          left: "84px",
          width: "1368px",
          height: "292px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* Row 1: Event Tagline + Verified Payment Badge */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                fontSize: "15px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#0C2D48",
              }}
            >
              THE STAGE 1 • RUN FOR A HEALTHIER BENGALURU
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "15px",
                fontWeight: 500,
                color: "#475569",
                marginTop: "2px",
              }}
            >
              {EVENT_DETAILS.eventShortDate.toUpperCase()} • 6:00 AM •{" "}
              {EVENT_DETAILS.venueName.toUpperCase()}, BENGALURU
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              backgroundColor: "#10B981",
              color: "#FFFFFF",
              fontSize: "20px",
              fontWeight: 700,
              letterSpacing: "0.08em",
              padding: "10px 26px",
              borderRadius: "12px",
            }}
          >
            PAYMENT STATUS: PAID / CONFIRMED
          </div>
        </div>

        {/* Row 2: Highlighted Registration ID + Participant Name */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            backgroundColor: "#F8FAFC",
            border: "2px solid #CBD5E1",
            borderRadius: "18px",
            padding: "18px 32px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", maxWidth: "820px" }}>
            <div
              style={{
                display: "flex",
                fontSize: "14px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#475569",
              }}
            >
              PARTICIPANT NAME
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "Anton",
                fontSize: `${nameHeroFontSize}px`,
                color: "#0C2D48",
                letterSpacing: "0.02em",
                lineHeight: 1.05,
                marginTop: "4px",
              }}
            >
              {participantName}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              backgroundColor: "#E0F2FE",
              border: "2px solid #38BDF8",
              borderRadius: "14px",
              padding: "12px 26px",
            }}
          >
            <div
              style={{
                display: "flex",
                fontSize: "13px",
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: "#0C2D48",
              }}
            >
              REGISTRATION ID
            </div>
            <div
              style={{
                display: "flex",
                fontFamily: "Anton",
                fontSize: "40px",
                letterSpacing: "0.06em",
                color: "#0C2D48",
                lineHeight: 1.05,
                marginTop: "4px",
              }}
            >
              {participant.registration_id}
            </div>
          </div>
        </div>

        {/* Row 3: Official Confirmation Statement */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: "16px",
              fontWeight: 500,
              color: "#334155",
            }}
          >
            This pass confirms the participant&apos;s successful registration.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "13px",
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#0C2D48",
            }}
          >
            T-SHIRT SIZE: {participant.tshirt_size} • BIB, MEDAL, CERT &amp; REFRESHMENT INCLUSIVE
          </div>
        </div>
      </div>

      {/* Bottom Left Icon Slot (next to Person Silhouette | ) */}
      <div
        style={{
          position: "absolute",
          top: "776px",
          left: "348px",
          width: "430px",
          height: "96px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.14em",
            color: "#475569",
          }}
        >
          PARTICIPANT
        </div>
        <div
          style={{
            display: "flex",
            fontFamily: "Anton",
            fontSize: `${nameBottomFontSize}px`,
            color: "#0C2D48",
            letterSpacing: "0.02em",
            lineHeight: 1.1,
            marginTop: "2px",
          }}
        >
          {participantName.slice(0, 26)}
        </div>
      </div>

      {/* Bottom Right Icon Slot (next to Running Shoe | ) */}
      <div
        style={{
          position: "absolute",
          top: "776px",
          left: "1012px",
          width: "440px",
          height: "96px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: "13px",
            fontWeight: 700,
            letterSpacing: "0.14em",
            color: "#475569",
          }}
        >
          RACE CATEGORY
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "baseline",
          }}
        >
          <span
            style={{
              fontFamily: "Anton",
              fontSize: "34px",
              color: "#0C2D48",
              letterSpacing: "0.03em",
              lineHeight: 1.05,
            }}
          >
            {categoryShort}
          </span>
          <span
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "#10B981",
              marginLeft: "12px",
              letterSpacing: "0.06em",
            }}
          >
            {categoryFull}
          </span>
        </div>
      </div>
    </div>
  );

  const response = new ImageResponse(element, {
    width: 1536,
    height: 1023,
    fonts: [
      {
        name: "Anton",
        data: assets.antonFont,
        style: "normal",
        weight: 400,
      },
      {
        name: "Poppins",
        data: assets.poppinsBold,
        style: "normal",
        weight: 700,
      },
      {
        name: "Poppins",
        data: assets.poppinsMedium,
        style: "normal",
        weight: 500,
      },
    ],
  });

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
