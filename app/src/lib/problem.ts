/** Something that went wrong and is already explained in the courier's words; other errors carry technical text. */
export class Problem extends Error {}

export const explain = (e: unknown, otherwise: string): string => (e instanceof Problem ? e.message : otherwise);
