import { HttpParams } from '@angular/common/http';

type ParamsInput = Record<string, string | number | boolean | null | undefined>;

export function buildParams(values: ParamsInput): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === null || value === undefined) {
      continue;
    }
    if (typeof value === 'string' && value.trim() === '') {
      continue;
    }
    params = params.set(key, String(value));
  }
  return params;
}
