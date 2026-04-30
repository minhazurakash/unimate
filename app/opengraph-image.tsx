import { ImageResponse } from "next/og";

export const alt = "Unimate — AI companion for conversation, advice, and listening";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #4f46e5 0%, #7c3aed 52%, #5b21b6 100%)",
          padding: "64px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            gap: 28,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 120,
              height: 120,
              borderRadius: 28,
              background: "linear-gradient(145deg, #ffffff 12%, #e0e7ff)",
              boxShadow:
                "0 24px 80px rgba(15,23,42,0.35), inset 0 1px 0 rgba(255,255,255,0.95)",
              color: "#4338ca",
              fontSize: 64,
              fontWeight: 700,
              fontFamily:
                "ui-rounded, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
            }}
          >
            U
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 14,
              maxWidth: 780,
            }}
          >
            <div
              style={{
                fontSize: 74,
                fontWeight: 800,
                letterSpacing: -3,
                color: "#fafafa",
                lineHeight: 1.03,
                fontFamily:
                  "ui-rounded, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
              }}
            >
              Unimate
            </div>
            <div
              style={{
                fontSize: 32,
                fontWeight: 500,
                letterSpacing: -0.8,
                color: "rgba(250,250,250,0.92)",
                lineHeight: 1.35,
                fontFamily:
                  "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
              }}
            >
              Listen · advise · unwind — your calm AI companion for real conversation.
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
