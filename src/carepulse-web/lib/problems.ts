export interface IntakeProblem {
  code: string;
  label: string;
  category: "Mental" | "Physical" | "Other";
}

/** Keep this list aligned with CarePulse.Api IntakeProblems. */
export const INTAKE_PROBLEMS: IntakeProblem[] = [
  { code: "anxiety", label: "Anxiety", category: "Mental" },
  { code: "depression", label: "Depression", category: "Mental" },
  { code: "adhd", label: "ADHD", category: "Mental" },
  { code: "bipolar", label: "Bipolar disorder", category: "Mental" },
  { code: "ptsd", label: "PTSD", category: "Mental" },
  { code: "insomnia", label: "Insomnia", category: "Mental" },
  { code: "substance-use", label: "Substance use", category: "Mental" },
  { code: "hypertension", label: "Hypertension", category: "Physical" },
  { code: "diabetes", label: "Diabetes", category: "Physical" },
  { code: "asthma", label: "Asthma", category: "Physical" },
  { code: "back-pain", label: "Back pain", category: "Physical" },
  { code: "arthritis", label: "Arthritis", category: "Physical" },
  { code: "migraine", label: "Migraine", category: "Physical" },
  { code: "chest-pain", label: "Chest pain", category: "Physical" },
  { code: "injury", label: "Injury", category: "Physical" },
  { code: "annual-physical", label: "Annual physical", category: "Physical" },
  { code: "other", label: "Other / specific", category: "Other" },
];

export const SEX_OPTIONS = ["Female", "Male", "Intersex", "Unspecified"] as const;

export const GENDER_OPTIONS = ["Woman", "Man", "Nonbinary", "Prefer not to say", "Specific"] as const;

export const COMMON_MEDICATIONS = [
  "Lisinopril",
  "Amlodipine",
  "Metoprolol",
  "Atorvastatin",
  "Metformin",
  "Insulin glargine",
  "Levothyroxine",
  "Albuterol",
  "Omeprazole",
  "Ibuprofen",
  "Acetaminophen",
  "Amoxicillin",
  "Prednisone",
  "Sumatriptan",
  "Gabapentin",
  "Sertraline",
  "Escitalopram",
  "Fluoxetine",
] as const;
