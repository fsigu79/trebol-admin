import { InjectionToken } from '@angular/core';
import { environment } from '@env/environment';

/** API base URL. HTTP adapters inject it instead of reading `environment`. */
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiUrl,
});
