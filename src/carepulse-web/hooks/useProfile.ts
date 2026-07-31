"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  changeMyPassword,
  getApiErrorMessage,
  getMyProfile,
  updateMyProfile,
} from "@/lib/api";
import type { ChangePasswordDto, UpdateProfileDto } from "@/lib/types";

export const profileKeys = {
  all: ["profile"] as const,
  me: () => [...profileKeys.all, "me"] as const,
};

export function useMyProfile() {
  return useQuery({
    queryKey: profileKeys.me(),
    queryFn: getMyProfile,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfileDto) => updateMyProfile(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: profileKeys.all });
    },
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useUpdateProfile]", getApiErrorMessage(error));
      }
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: ChangePasswordDto) => changeMyPassword(payload),
    onError: (error) => {
      if (process.env.NODE_ENV === "development") {
        console.error("[useChangePassword]", getApiErrorMessage(error));
      }
    },
  });
}
