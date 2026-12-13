// Nom de l'en-tête qui transporte le slug de la société, du middleware vers le
// serveur. Isolé dans son propre module sans aucune dépendance : le middleware
// tourne sur le runtime Edge, où importer tenant.ts tirerait Prisma et
// react/cache dans le bundle.
export const COMPANY_HEADER = "x-company-slug";
