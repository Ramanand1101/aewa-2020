"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getToken } from "@/lib/api";

const ADMIN_ROLES = ["district_team", "division_team", "state_team", "super_admin"];

/**
 * Client-side guard for admin-only pages that live outside /admin.
 * Returns { ready, user }. While !ready, render a loader; non-admins are
 * redirected to `redirectTo`.
 */
export function useAdminGuard(redirectTo = "/") {
  const router = useRouter();
  const [state, setState] = useState({ ready: false, user: null });

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
      return;
    }
    apiFetch("/api/auth/me")
      .then(({ user }) => {
        if (!user || !ADMIN_ROLES.includes(user.role)) {
          router.replace(redirectTo);
          return;
        }
        setState({ ready: true, user });
      })
      .catch(() => router.replace("/login"));
  }, [router, redirectTo]);

  return state;
}
