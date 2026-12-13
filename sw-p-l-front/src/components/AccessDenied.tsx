import { ShieldOff } from "lucide-react";

export default function AccessDenied({ feature }: { feature: string }) {
  return (
    <div className="max-w-md mx-auto mt-16 text-center">
      <div className="mx-auto mb-4 h-11 w-11 rounded-full bg-ink-900 border border-ink-600 grid place-items-center text-mist-400">
        <ShieldOff size={19} />
      </div>
      <h2 className="text-mist-50 font-semibold mb-1.5">Accès non autorisé</h2>
      <p className="text-mist-400 text-sm leading-relaxed">
        Ton rôle actuel n'a pas accès à «&nbsp;{feature}&nbsp;». Un manager peut activer cet accès depuis
        Paramètres → Rôles &amp; permissions.
      </p>
    </div>
  );
}
