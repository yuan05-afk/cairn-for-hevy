/** Invisible and direction-changing characters, used to hide words or flip text. */
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b\u200c\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g;

/** Plain text with line breaks. */
export const cleanText = (s: string) =>
  s.normalize("NFC").replace(/\r\n?/g, "\n").replace(HIDDEN, "").replace(/\n{3,}/g, "\n\n").trim();

/** Plain text on one line. */
export const cleanLine = (s: string) => cleanText(s).replace(/\s+/g, " ");
