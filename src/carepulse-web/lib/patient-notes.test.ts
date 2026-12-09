import { describe, expect, it } from "vitest";
import { buildPatientNotes } from "./patient-notes";

describe("patient notes", () => {
  it("labels a chart note as Profile and a visit note as Appointment", () => {
    const notes = buildPatientNotes({
      profileNote: "  Reviewed your chart.  ",
      profileAuthor: "Maya Chen",
      visits: [
        {
          id: "visit-1",
          reason: "Follow-up consult",
          practitionerName: "Maya Chen",
          at: "2026-12-11T15:00:00.000Z",
          notes: "Blood pressure at goal.",
        },
        {
          id: "visit-2",
          reason: "Cancelled check",
          practitionerName: "Maya Chen",
          at: "2026-12-16T16:00:00.000Z",
          notes: "   ",
        },
      ],
      formatWhen: (iso) => iso,
    });

    expect(notes.map((note) => note.kind)).toEqual(["Profile", "Appointment"]);
    expect(notes[0]).toMatchObject({
      title: "On your chart",
      author: "Maya Chen",
      body: "Reviewed your chart.",
    });
    expect(notes[1]).toMatchObject({
      title: "Follow-up consult",
      author: "Maya Chen",
      when: "2026-12-11T15:00:00.000Z",
      body: "Blood pressure at goal.",
    });
  });

  it("says the clinic wrote the note when no author is stored", () => {
    const notes = buildPatientNotes({
      profileNote: "Updated after intake.",
      visits: [],
      formatWhen: (iso) => iso,
    });

    expect(notes).toEqual([
      {
        id: "profile",
        kind: "Profile",
        title: "On your chart",
        author: "Your clinic",
        when: null,
        body: "Updated after intake.",
      },
    ]);
  });
});
