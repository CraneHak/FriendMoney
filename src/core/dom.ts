// Typed element lookups. Every id used here exists in index.html.
export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const $input = (id: string): HTMLInputElement => $<HTMLInputElement>(id);
