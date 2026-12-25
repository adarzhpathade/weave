import { describe, expect, it } from "vitest";
import { editorFitsAddress } from "./editorAddress";

describe("editorFitsAddress", () => {
  it("keeps the editor for the note in the address", () => {
    expect(editorFitsAddress("/notes/a", "a", false)).toBe("ok");
    expect(editorFitsAddress("/notes/a", "a", true)).toBe("ok");
    expect(editorFitsAddress("/notes/new", null, false)).toBe("ok");
  });

  it("starts empty when New note is opened again, saved or not", () => {
    expect(editorFitsAddress("/notes/new", "a", true)).toBe("start-empty");
    expect(editorFitsAddress("/notes/new", null, true)).toBe("start-empty");
  });

  it("loads the page when the address names another note", () => {
    expect(editorFitsAddress("/notes/a", "copy-of-a", true)).toBe("load-page");
    expect(editorFitsAddress("/notes/a", null, true)).toBe("load-page");
  });

  it("ignores addresses outside the editor", () => {
    expect(editorFitsAddress("/notes", "a", true)).toBe("ok");
    expect(editorFitsAddress("/home", null, true)).toBe("ok");
  });
});
