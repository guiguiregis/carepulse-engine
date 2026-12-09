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
  list: (search?: string, page = 1, pageSize = 25) =>
    [...patientKeys.all, "list", search?.trim() || "", page, pageSize] as const,
  detail: (id: string) => [...patientKeys.all, "detail", id] as const,
};

/** Fetches one page of patients from GET /api/patients. */
export function usePatients(search?: string, page = 1, pageSize = 25, enabled = true) {
  const normalized = search?.trim() || "";

  return useQuery({
    queryKey: patientKeys.list(normalized, page, pageSize),
    queryFn: () => getPatients(normalized || undefined, page, pageSize),
    enabled,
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
