import positions from "./poster-positions.json";
import { key, type Film } from "./credits";
export function posterCell(film: Film) {
  return (positions as Record<string, number>)[key(film.title, film.year)];
}
export function paintPoster(
  c: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  film: Film,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const cell = posterCell(film);
  if (cell === undefined || !image || !image.naturalWidth) return false;
  c.drawImage(
    image,
    (cell % 16) * 100,
    Math.floor(cell / 16) * 150,
    100,
    150,
    x,
    y,
    w,
    h,
  );
  return true;
}
