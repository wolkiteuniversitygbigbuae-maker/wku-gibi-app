// ==============================================================================
// WKU GIBI GUBAE - CONFIGURATION & GOOGLE SHEETS API ENDPOINT
// ==============================================================================

const GAS_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyuDTGPm0LX1aiKowbHLZp2ZktkmseTNTDIPmJDD6csT-rfH0ZFKBHcRTEuNv-lUC4U/exec";
const SPREADSHEET_ID = "1dszzVsU4xZg-IRDsNcptDSrIm7MLgzhrY7hUqGSX_A4";

// Persist in localStorage if not set
if (!localStorage.getItem("GAS_WEB_APP_URL")) {
  localStorage.setItem("GAS_WEB_APP_URL", GAS_WEB_APP_URL);
}

const CONFIG = {
  GAS_WEB_APP_URL: GAS_WEB_APP_URL,
  SPREADSHEET_ID: SPREADSHEET_ID,
  VOICE: "am-ET-AmehaNeural",
  DEFAULT_STUDENT_ID: "WKUGG 0001/19",
  DEFAULT_FAMILY_ID: "FAM-0001",
  TUNNEL_URL: "https://shoulder-mining-harley-obviously.trycloudflare.com",
  TUNNEL_PROVIDER: "Cloudflare (Zero-Password / Direct HTTPS)"
};

window.CONFIG = CONFIG;
