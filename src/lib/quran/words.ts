const LETTER = /[\u0621-\u063A\u0641-\u064A\u0671]/;

/** Splits an ayah into words without changing it: pause marks written as separate tokens stay with their word, so joining with spaces gives the text back. */
export function toWords(text: string): string[] {
  const out: string[] = [];
  let lead = "";
  for (const token of text.split(" ")) {
    if (LETTER.test(token)) {
      out.push(lead + token);
      lead = "";
    } else if (out.length) out[out.length - 1] += ` ${token}`;
    else lead += `${token} `;
  }
  return lead ? [...out, lead.trimEnd()] : out;
}
