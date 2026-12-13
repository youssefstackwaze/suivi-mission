/** @type {import('next').NextConfig} */
const nextConfig = {
  // Sortie autonome : Next produit un dossier .next/standalone contenant le
  // serveur et les seules dépendances réellement utilisées. Sans ça, l'image
  // Docker devrait embarquer tout node_modules.
  output: "standalone",
};

export default nextConfig;
