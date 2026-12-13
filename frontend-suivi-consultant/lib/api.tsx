export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/**
 * Appel API authentifié qui ne jette pas : renvoie { ok, status, data }.
 * `data` contient le JSON renvoyé (ex. { detail: "..." } sur erreur FastAPI).
 */
export async function apiRequest<T = unknown>(
  path: string,
  token: string | null,
  options: RequestInit = {}
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data =
    res.status === 204 ? null : ((await res.json().catch(() => null)) as T | null);
  return { ok: res.ok, status: res.status, data };
}


export async function login(path:string,token:string|null,options: RequestInit = {}){

     const res=await fetch(`${API_BASE}${path}`,{
        ...options,
        headers:{
            "Content-Type": "application/json",
            ...options.headers,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),


        }

     })   

     console.log(res);
     
       if (!res.ok) throw new Error(`Erreur API ${res.status}`);
        return res.status === 204 ? null : res.json();
}