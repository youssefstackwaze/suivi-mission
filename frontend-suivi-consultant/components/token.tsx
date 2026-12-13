"use client";

import { useAuth } from "@clerk/nextjs";
import { login } from "@/lib/api";




export function useUser() {
  const { getToken } = useAuth();


   async function gettoken(){
    return await getToken({
      template: "backend-test",
    });

}

  async function charger() {
    
     const token =await gettoken()
    return await login("/login", token);
  }

  return { charger };
}