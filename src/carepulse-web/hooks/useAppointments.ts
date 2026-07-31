"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createAppointment,
  getAppointments,
  getApiErrorMessage,
  getUsers,
} from "@/lib/api";
import type { CreateAppointmentRequest } from "@/lib/types";

export const appointmentKeys = {
  all: ["appointments"] as const,
  list: () => [...appointmentKeys.all, "list"] as const,
};

export const userKeys = {
  all: ["users"] as const,
  list: () => [...userKeys.all, "list"] as const,
};

/** Fetches appointments from GET /api/appointments. */
export function useAppointments() {
  return useQuery({
    queryKey: appointmentKeys.list(),
    queryFn: getAppointments,
  });
}

/** Creates an appointment and refreshes the appointments list on success. */
export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAppointmentRequest) => createAppointment(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useCreateAppointment]", getApiErrorMessage(error));
      }
    },
  });
}

/** Loads users for the create-appointment patient / practitioner selectors. */
export function useUsers() {
  return useQuery({
    queryKey: userKeys.list(),
    queryFn: getUsers,
    staleTime: 60_000,
  });
}
