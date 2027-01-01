/** Small enough to keep inside the plan itself, so backups carry it. */
export const isIcon = (x: unknown): x is string => typeof x === 'string' && x.length < 300_000 && /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(x);
