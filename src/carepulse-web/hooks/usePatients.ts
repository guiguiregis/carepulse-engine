"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createPatient,
  deletePatient,
  getApiErrorMessage,
  getPatients,
  updatePatient,
} from "@/lib/api";
import type { CreatePatientDto, UpdatePatientDto } from "@/lib/types";

export const patientKeys = {
  all: ["patients"] as const,
  list: (search?: string) =>
    [...patientKeys.all, "list", search?.trim() || ""] as const,
  detail: (id: string) => [...patientKeys.all, "detail", id] as const,
};

/** Fetches patients from GET /api/patients with optional search. */
export function usePatients(search?: string) {
  const normalized = search?.trim() || "";

  return useQuery({
    queryKey: patientKeys.list(normalized),
    queryFn: () => getPatients(normalized || undefined),
  });
}

/** Creates a patient and invalidates the patients list. */
export function useCreatePatient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreatePatientDto) => createPatient(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: patientKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useCreatePatient]", getApiErrorMessage(error));
      }
    },
  });
}

/** Updates a patient and invalidates the patients list. */
export function useUpdatePatient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdatePatientDto;
    }) => updatePatient(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: patientKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useUpdatePatient]", getApiErrorMessage(error));
      }
    },
  });
}

/** Deletes a patient and invalidates the patients list. */
export function useDeletePatient() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deletePatient(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: patientKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useDeletePatient]", getApiErrorMessage(error));
      }
    },
  });
}
