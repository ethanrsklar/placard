// Finishes a site the way a person would, so tests about other things can publish it.
import { gate } from '../shared/audit.js';
import { cleanDoc } from '../shared/render.js';

export function ready(doc, media = {}) {
  const d = cleanDoc(structuredClone(doc)); d.a11y.email ||= 'access@school.test';
  for (let i = 0; i < 5; i++) for (const x of gate(d, media, {}).review) d.a11y.signed[x.key] = { by: 'Test Reviewer', at: 1 };
  return d;
}
