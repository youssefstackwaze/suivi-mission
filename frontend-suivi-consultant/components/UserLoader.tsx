"use client";

import { useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { useUser } from "@/components/token";
import { useAppDispatch } from "@/lib/hooks";
import { setUser, setUserLoading, setUserError, clearUser } from "@/lib/userSlice";
import type User from "@/interface/user";

export default function UserLoader() {
  const { isLoaded, isSignedIn } = useAuth();
  const { charger } = useUser();
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!isLoaded) return;                    // Clerk pas encore prêt
    if (!isSignedIn) { dispatch(clearUser()); return; }  // déconnecté → on vide

    let cancelled = false;
    (async () => {
      try {
        dispatch(setUserLoading());
        const data: User = await charger();   // réutilise ton hook existant
        if (!cancelled) dispatch(setUser(data));
      } catch (error) {
        if (!cancelled)
          dispatch(setUserError(error instanceof Error ? error.message : "Erreur de chargement"));
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded, isSignedIn]);

  return null; // ce composant n'affiche rien, il remplit juste le store
}
