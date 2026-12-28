import { describe, expect, it } from "vitest";
import { chunkPages, chunkText } from "./chunk";

describe("lib/ai/rag/chunk", () => {
  it("returns [] for empty or whitespace-only text", () => {
    expect(chunkText("")).toEqual([]);
    expect(chunkText("   \n\t\r\n  ")).toEqual([]);
  });

  it("returns a single trimmed chunk for short text", () => {
    expect(chunkText("  Paging divides memory into fixed-size frames.  ")).toEqual([
      "Paging divides memory into fixed-size frames.",
    ]);
  });

  it("splits long text at paragraph and sentence boundaries with overlap and no empty chunks", () => {
    const sentence =
      "Virtual memory maps logical addresses to physical frames using page tables and a TLB cache. ";
    const paragraph = sentence.repeat(12).trim(); // ~1080 chars
    const fullText = [paragraph, paragraph, paragraph].join("\n\n");

    const chunks = chunkText(fullText);

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
      expect(chunk.length).toBeLessThanOrEqual(1600);
    }

    // Consecutive chunks share overlapping text from the tail of the previous chunk.
    const tail = chunks[0]!.slice(-80);
    expect(chunks[1]!.includes(tail.slice(0, 40))).toBe(true);
  });

  it("handles unbroken strings longer than chunk size without looping", () => {
    const longToken = "a".repeat(3500);
    const chunks = chunkText(longToken);

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
      expect(chunk.length).toBeLessThanOrEqual(1600);
    }
  });

  it("chunks pages with 1-based page numbers and skips empty pages", () => {
    const longPage = "TCP provides reliable ordered byte-stream delivery. ".repeat(45);
    const pages = ["   ", "First page content.", "", longPage];

    const result = chunkPages(pages);

    expect(result[0]).toEqual({ page: 2, content: "First page content." });
    expect(result.some((item) => item.page === 1 || item.page === 3)).toBe(false);
    expect(result.filter((item) => item.page === 4).length).toBeGreaterThanOrEqual(2);
  });
});
