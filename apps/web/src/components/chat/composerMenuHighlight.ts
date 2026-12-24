import { ID_RETOUR } from "../j3/menuSlash.logic";

export function resolveComposerMenuActiveItemId(input: {
  items: ReadonlyArray<{ id: string }>;
  highlightedItemId: string | null;
  currentSearchKey: string | null;
  highlightedSearchKey: string | null;
}): string | null {
  if (input.items.length === 0) {
    return null;
  }

  if (
    input.currentSearchKey === input.highlightedSearchKey &&
    input.highlightedItemId &&
    input.items.some((item) => item.id === input.highlightedItemId)
  ) {
    return input.highlightedItemId;
  }

  // Une section ouverte commence sur sa première entrée, pas sur la ligne de retour.
  return (input.items.find((item) => item.id !== ID_RETOUR) ?? input.items[0])?.id ?? null;
}
