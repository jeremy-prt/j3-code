// oxlint-disable t3code/no-untranslated-copy -- J3 n'existe qu'en français
export function questionArchivage(nombre: number): string {
  return nombre === 1
    ? "Archiver le fil clos ?\nIl reste disponible dans Réglages > Archive."
    : `Archiver les ${nombre} fils clos ?\nIls restent disponibles dans Réglages > Archive.`;
}

export function messageEchec(echecs: number): string {
  return echecs === 1
    ? "1 fil n'a pas pu être archivé"
    : `${echecs} fils n'ont pas pu être archivés`;
}

/** Archive les fils un par un, sans s'arrêter à un échec, et renvoie le nombre d'échecs. */
export async function archiverTout<Fil>(
  fils: ReadonlyArray<Fil>,
  archiver: (fil: Fil) => Promise<boolean>,
): Promise<number> {
  let echecs = 0;
  for (const fil of fils) {
    const reussi = await archiver(fil).catch(() => false);
    if (!reussi) echecs += 1;
  }
  return echecs;
}
