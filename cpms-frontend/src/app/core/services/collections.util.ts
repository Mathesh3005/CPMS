import { EMPTY, Observable, expand, map, toArray } from 'rxjs';
import { PageResponse } from '../models';

export interface Collected<T> {
  items: T[];
  complete: boolean;
  totalElements: number;
}

export function collectAllPages<T>(
  fetchPage: (page: number) => Observable<PageResponse<T>>,
  maxPages = 50,
): Observable<Collected<T>> {
  return fetchPage(0).pipe(
    expand((response) =>
      response.last || response.page + 1 >= maxPages || response.content.length === 0
        ? EMPTY
        : fetchPage(response.page + 1),
    ),
    toArray(),
    map((pages) => {
      const last = pages[pages.length - 1];
      const items = pages.reduce<T[]>((acc, page) => acc.concat(page.content), []);
      return {
        items,
        complete: last !== undefined && last.last,
        totalElements: last?.totalElements ?? items.length,
      };
    }),
  );
}
