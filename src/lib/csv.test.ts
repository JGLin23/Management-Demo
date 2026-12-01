import { describe, expect, it } from "vitest";

import { toCsv } from "./csv";

describe("CSV export", () => {
  it("joins rows with CRLF so Excel reads them as rows", () => {
    expect(toCsv([["Date", "Variance"], ["2026-11-23", -12.4]])).toBe(
      "Date,Variance\r\n2026-11-23,-12.4",
    );
  });

  it("quotes cells that contain a comma, a quote or a newline", () => {
    expect(toCsv([["a,b"]])).toBe('"a,b"');
    expect(toCsv([['say "hi"']])).toBe('"say ""hi"""');
    expect(toCsv([["line 1\nline 2"]])).toBe('"line 1\nline 2"');
  });

  it("writes empty cells for null and undefined", () => {
    expect(toCsv([[null, undefined, ""]])).toBe(",,");
  });

  it("survives an empty sheet", () => {
    expect(toCsv([])).toBe("");
  });
});
