// oxlint-disable t3code/no-untranslated-copy -- J3 n'existe qu'en français
/** « Mettre à jour Claude Code ? » : nomme ce qui change plutôt que le nombre de machines. */
export function titreMiseAJour(noms: ReadonlyArray<string>): string {
  return noms.length === 0 || noms.length > 2
    ? "Installer les mises à jour ?"
    : `Mettre à jour ${noms.join(" et ")} ?`;
}
