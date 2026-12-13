 export default interface User {
  id: string;
  nom: string;
  prenom:string
  email: string;
  role:string
}


export interface  Invitation {
  id: string;
  email: string;
  clerkUserId?: string;
  prenom: string;
  nom: string;
  statut?: boolean;
};