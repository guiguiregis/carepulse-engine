export interface PatientNoteSource {
  id: string;
  reason?: string | null;
  practitionerName?: string | null;
  at?: string | null;
  notes?: string | null;
}

export interface PatientNoteItem {
  id: string;
  kind: "Profile" | "Appointment";
  title: string;
  author: string;
  when: string | null;
  body: string;
}

/** Notes a doctor or admin left on the chart or on a visit. Blank visit notes are omitted. */
export function buildPatientNotes(input: {
  profileNote?: string | null;
  profileAuthor?: string | null;
  visits: PatientNoteSource[];
  formatWhen: (iso: string) => string;
}): PatientNoteItem[] {
  const notes: PatientNoteItem[] = [];
  const profile = input.profileNote?.trim();
  if (profile) {
    notes.push({
      id: "profile",
      kind: "Profile",
      title: "On your chart",
      author: input.profileAuthor?.trim() || "Your clinic",
      when: null,
      body: profile,
    });
  }

  for (const visit of input.visits) {
    const body = visit.notes?.trim();
    if (!body) continue;
    const at = visit.at?.trim();
    notes.push({
      id: visit.id,
      kind: "Appointment",
      title: visit.reason?.trim() || "Visit",
      author: visit.practitionerName?.trim() || "Your clinic",
      when: at ? input.formatWhen(at) : null,
      body,
    });
  }

  return notes;
}
