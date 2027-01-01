/** Des chats qui se déplacent ensemble : un chat seul, ou un chat et ses sous-chats. */
export type Bloc = ReadonlyArray<string>;

const ORDRE_MAX = 500;

/** Les chats rangés à la main, dans leur ordre. Un chat jamais rangé passe devant, comme un nouveau. */
export function rangerChats<T>(
  chats: ReadonlyArray<T>,
  ordre: ReadonlyArray<string> | undefined,
  cleDe: (chat: T) => string,
): ReadonlyArray<T> {
  if (ordre === undefined) return chats;
  const rangs = new Map(ordre.map((cle, rang) => [cle, rang]));
  const rang = (chat: T) => rangs.get(cleDe(chat)) ?? -1;
  return chats.toSorted((a, b) => rang(a) - rang(b));
}

/** Regroupe les chats en blocs, chacun à la place de son premier chat. */
export function regrouperBlocs(
  cles: ReadonlyArray<string>,
  blocDe: (cle: string) => Bloc | undefined,
): ReadonlyArray<Bloc> {
  const vus = new Set<string>();
  const presentes = new Set(cles);
  return cles.flatMap((cle) => {
    if (vus.has(cle)) return [];
    const bloc = (blocDe(cle) ?? [cle]).filter((membre) => presentes.has(membre));
    for (const membre of bloc) vus.add(membre);
    return [bloc];
  });
}

/**
 * Les blocs après le dépôt, ou `null` si rien ne bouge. `apres` est le bloc affiché juste au-dessus
 * du dépôt, `null` tout en haut.
 */
export function deplacerBloc(
  blocs: ReadonlyArray<Bloc>,
  deplace: Bloc,
  apres: Bloc | null,
): ReadonlyArray<Bloc> | null {
  if (deplace === apres) return null;
  const autres = blocs.filter((bloc) => bloc !== deplace);
  const place = apres === null ? 0 : autres.indexOf(apres) + 1;
  if (autres.length === blocs.length || (apres !== null && place === 0)) return null;
  const suite = [...autres.slice(0, place), deplace, ...autres.slice(place)];
  return suite.every((bloc, index) => bloc === blocs[index]) ? null : suite;
}

/**
 * Les blocs affichés à la suite depuis le haut. Le chat ouvert reste listé sous un dossier replié,
 * loin de sa vraie place : un dépôt à côté de lui ferait disparaître le chat déplacé.
 */
export function blocsContigus(
  blocs: ReadonlyArray<Bloc>,
  deplace: Bloc,
  affiche: (bloc: Bloc) => boolean,
): ReadonlyArray<Bloc> {
  const autres = blocs.filter((bloc) => bloc !== deplace);
  const fin = autres.findIndex((bloc) => !affiche(bloc));
  return fin === -1 ? autres : autres.slice(0, fin);
}

/** L'ordre à enregistrer. Un chat absent de la liste (clos, filtré) garde sa place après son voisin. */
export function fusionnerOrdre(
  ancien: ReadonlyArray<string>,
  nouveau: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const listes = new Set(nouveau);
  const ordre = [...nouveau];
  ancien.forEach((cle, index) => {
    if (listes.has(cle)) return;
    const voisin = index === 0 ? -1 : ordre.indexOf(ancien[index - 1]!);
    ordre.splice(voisin + 1, 0, cle);
  });
  if (ordre.length <= ORDRE_MAX) return ordre;
  // Trop long : les chats affichés d'abord, les absents seulement s'il reste de la place.
  let place = ORDRE_MAX - nouveau.length;
  return ordre.filter((cle) => listes.has(cle) || place-- > 0);
}
