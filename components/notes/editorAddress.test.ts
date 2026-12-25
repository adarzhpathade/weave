import { describe, expect, it } from "vitest";
import { editorFitsAddress } from "./editorAddress";

const state = { heldNoteId: null, shownBefore: true, unsavedText: false };

describe("editorFitsAddress", () => {
  it("keeps the editor for the note in the address", () => {
    expect(editorFitsAddress("/notes/a", { ...state, heldNoteId: "a" })).toBe("ok");
    expect(editorFitsAddress("/notes/new", { ...state, shownBefore: false })).toBe("ok");
  });

  it("starts empty when New note is opened again, so the previous note is not overwritten", () => {
    expect(editorFitsAddress("/notes/new", { ...state, heldNoteId: "a" })).toBe("start-empty");
    expect(editorFitsAddress("/notes/new", state)).toBe("start-empty");
    expect(editorFitsAddress("/notes/new", { ...state, heldNoteId: "a", unsavedText: true })).toBe(
      "start-empty",
    );
  });

  it("keeps text that could not be saved yet", () => {
    expect(editorFitsAddress("/notes/new", { ...state, unsavedText: true })).toBe("ok");
  });

  it("loads the page when the address names another note", () => {
    expect(editorFitsAddress("/notes/a", { ...state, heldNoteId: "b" })).toBe("load-page");
    expect(editorFitsAddress("/notes/a", state)).toBe("load-page");
  });

  it("ignores addresses outside the editor", () => {
    expect(editorFitsAddress("/notes", { ...state, heldNoteId: "a" })).toBe("ok");
    expect(editorFitsAddress("/home", state)).toBe("ok");
  });
});
