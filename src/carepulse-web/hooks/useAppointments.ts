"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  cancelAppointment,
  createAppointment,
  getApiErrorMessage,
  getAppointments,
  updateAppointment,
} from "@/lib/api";
import type { CreateAppointmentDto, UpdateAppointmentDto } from "@/lib/types";

export const appointmentKeys = {
  all: ["appointments"] as const,
  list: (page = 1, pageSize = 25) =>
    [...appointmentKeys.all, "list", page, pageSize] as const,
};

/** Fetches one page of appointments from GET /api/appointments. */
export function useAppointments(page = 1, pageSize = 25) {
  return useQuery({
    queryKey: appointmentKeys.list(page, pageSize),
    queryFn: () => getAppointments(page, pageSize),
  });
}

/** Creates an appointment and invalidates the appointments list. */
export function useCreateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAppointmentDto) => createAppointment(payload),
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

/** Updates an appointment (e.g. reschedule) and invalidates the list. */
export function useUpdateAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdateAppointmentDto;
    }) => updateAppointment(id, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useUpdateAppointment]", getApiErrorMessage(error));
      }
    },
  });
}

/** Cancels an appointment and invalidates the list. */
export function useCancelAppointment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => cancelAppointment(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: appointmentKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useCancelAppointment]", getApiErrorMessage(error));
      }
    },
  });
}
