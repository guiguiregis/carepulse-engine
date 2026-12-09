"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { getApiErrorMessage, getPractitioners, updateMyChart } from "@/lib/api";
import {
  COMMON_MEDICATIONS,
  GENDER_OPTIONS,
  INTAKE_PROBLEMS,
  SEX_OPTIONS,
} from "@/lib/problems";
import type { Patient } from "@/lib/types";

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

const fieldClass =
  "min-h-[44px] w-full rounded-xl border border-[var(--line)] bg-white px-3 outline-none ring-[var(--accent)] focus:ring-2";

function dateValue(value?: string | null) {
  return value ? value.slice(0, 10) : "";
}

export function PatientHealthForm({
  chart,
  onSaved,
}: {
  chart: Patient;
  onSaved: (patient: Patient) => void;
}) {
  const doctors = useQuery({
    queryKey: ["practitioners"],
    queryFn: getPractitioners,
  });
  const [firstName, setFirstName] = useState(chart.firstName);
  const [lastName, setLastName] = useState(chart.lastName);
  const [email, setEmail] = useState(chart.email);
  const [phoneNumber, setPhoneNumber] = useState(chart.phoneNumber ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(dateValue(chart.dateOfBirth));
  const [bloodType, setBloodType] = useState(chart.bloodType ?? "");
  const [sex, setSex] = useState(chart.sex ?? "");
  const [gender, setGender] = useState(chart.gender ?? "");
  const [genderDetail, setGenderDetail] = useState(chart.genderDetail ?? "");
  const [problemCode, setProblemCode] = useState(chart.problemCode ?? "");
  const [problemDetail, setProblemDetail] = useState(chart.problemDetail ?? "");
  const [allergies, setAllergies] = useState(chart.allergies ?? "");
  const [emergencyContactName, setEmergencyContactName] = useState(
    chart.emergencyContactName ?? "",
  );
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(
    chart.emergencyContactPhone ?? "",
  );
  const [assignedPractitionerId, setAssignedPractitionerId] = useState(
    chart.assignedPractitionerId ?? "",
  );
  const [medications, setMedications] = useState<string[]>(chart.medications ?? []);
  const [specificMedication, setSpecificMedication] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const toggleMedication = (name: string) => {
    setMedications((current) =>
      current.some((item) => item.toLowerCase() === name.toLowerCase())
        ? current.filter((item) => item.toLowerCase() !== name.toLowerCase())
        : [...current, name],
    );
  };

  const addSpecific = () => {
    const name = specificMedication.trim();
    if (!name) return;
    if (!medications.some((item) => item.toLowerCase() === name.toLowerCase())) {
      setMedications((current) => [...current, name]);
    }
    setSpecificMedication("");
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const updated = await updateMyChart({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
        dateOfBirth: dateOfBirth || undefined,
        bloodType: bloodType || undefined,
        sex: sex || undefined,
        gender: gender || undefined,
        genderDetail: gender === "Specific" ? genderDetail.trim() : undefined,
        problemCode: problemCode || undefined,
        problemDetail: problemDetail.trim() || undefined,
        allergies: allergies.trim() || undefined,
        emergencyContactName: emergencyContactName.trim() || undefined,
        emergencyContactPhone: emergencyContactPhone.trim() || undefined,
        assignedPractitionerId: assignedPractitionerId || undefined,
        medications,
      });
      onSaved(updated);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">First name</span>
        <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Last name</span>
        <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1.5 text-sm sm:col-span-2">
        <span className="font-medium text-[var(--ink)]">Email</span>
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Phone</span>
        <input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className={fieldClass} placeholder="+1-555-0142" />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Date of birth</span>
        <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Blood type</span>
        <select value={bloodType} onChange={(e) => setBloodType(e.target.value)} className={fieldClass}>
          <option value="">Not specified</option>
          {BLOOD_TYPES.map((type) => (
            <option key={type} value={type}>{type}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Sex</span>
        <select value={sex} onChange={(e) => setSex(e.target.value)} className={fieldClass}>
          <option value="">Not specified</option>
          {SEX_OPTIONS.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Gender</span>
        <select value={gender} onChange={(e) => setGender(e.target.value)} className={fieldClass}>
          <option value="">Not specified</option>
          {GENDER_OPTIONS.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </label>
      {gender === "Specific" ? (
        <label className="block space-y-1.5 text-sm sm:col-span-2">
          <span className="font-medium text-[var(--ink)]">Specific gender</span>
          <input required value={genderDetail} onChange={(e) => setGenderDetail(e.target.value)} className={fieldClass} />
        </label>
      ) : null}
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Problem</span>
        <select value={problemCode} onChange={(e) => setProblemCode(e.target.value)} className={fieldClass}>
          <option value="">Not specified</option>
          {INTAKE_PROBLEMS.map((problem) => (
            <option key={problem.code} value={problem.code}>
              {problem.category}: {problem.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Problem detail</span>
        <input
          required={problemCode === "other"}
          value={problemDetail}
          onChange={(e) => setProblemDetail(e.target.value)}
          className={fieldClass}
        />
      </label>
      <label className="block space-y-1.5 text-sm sm:col-span-2">
        <span className="font-medium text-[var(--ink)]">Allergies</span>
        <input value={allergies} onChange={(e) => setAllergies(e.target.value)} className={fieldClass} />
      </label>
      <div className="space-y-2 sm:col-span-2">
        <p className="text-sm font-medium text-[var(--ink)]">Medications</p>
        <div className="flex flex-wrap gap-2">
          {COMMON_MEDICATIONS.map((name) => {
            const selected = medications.some((item) => item.toLowerCase() === name.toLowerCase());
            return (
              <button
                key={name}
                type="button"
                onClick={() => toggleMedication(name)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset ${
                  selected
                    ? "bg-[var(--accent-soft)] text-[var(--accent-ink)] ring-[var(--accent)]"
                    : "bg-white text-[var(--ink)] ring-[var(--line)]"
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
        {medications.some(
          (name) => !COMMON_MEDICATIONS.some((common) => common.toLowerCase() === name.toLowerCase()),
        ) ? (
          <div className="flex flex-wrap gap-2">
            {medications
              .filter((name) => !COMMON_MEDICATIONS.some((common) => common.toLowerCase() === name.toLowerCase()))
              .map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => toggleMedication(name)}
                  className="rounded-full bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-ink)] ring-1 ring-inset ring-[var(--accent)]"
                >
                  {name}
                </button>
              ))}
          </div>
        ) : null}
        <div className="flex gap-2">
          <input
            value={specificMedication}
            onChange={(e) => setSpecificMedication(e.target.value)}
            placeholder="Specific medication"
            className={fieldClass}
          />
          <button
            type="button"
            onClick={addSpecific}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-[var(--line)] px-3 text-sm font-medium text-[var(--ink)]"
          >
            Add
          </button>
        </div>
      </div>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Emergency contact</span>
        <input value={emergencyContactName} onChange={(e) => setEmergencyContactName(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span className="font-medium text-[var(--ink)]">Emergency phone</span>
        <input value={emergencyContactPhone} onChange={(e) => setEmergencyContactPhone(e.target.value)} className={fieldClass} />
      </label>
      <label className="block space-y-1.5 text-sm sm:col-span-2">
        <span className="font-medium text-[var(--ink)]">Preferred doctor</span>
        <select
          value={assignedPractitionerId}
          onChange={(e) => setAssignedPractitionerId(e.target.value)}
          className={fieldClass}
        >
          <option value="">No preference</option>
          {(doctors.data ?? []).map((doctor) => (
            <option key={doctor.id} value={doctor.id}>
              {doctor.firstName} {doctor.lastName}
              {doctor.specialty ? ` · ${doctor.specialty}` : ""}
            </option>
          ))}
        </select>
      </label>
      {chart.medicalNotes ? (
        <p className="rounded-xl border border-[var(--line)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--ink-muted)] sm:col-span-2">
          Clinic note: {chart.medicalNotes}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-[var(--danger)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger)] sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save profile"
          )}
        </button>
      </div>
    </form>
  );
}
