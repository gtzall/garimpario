import { savedList } from "./savedList";

const favorites = savedList("garimpario:favoritas", 200);

export function toggleFavorite(id: string) {
  const now = favorites.read();
  favorites.write(now.includes(id) ? now.filter((x) => x !== id) : [id, ...now]);
}

export const useFavorites = favorites.use;
