import { randomBytes } from "node:crypto";

const ALPHABET = "ABCDEFGHJKMNPQRSTVWXYZ23456789"; // no 0/O/1/I/L
const pick = (n: number) =>
  Array.from(randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join("");

/** e.g. RC-7K3QX-M9TD2 (30^10 possibilities) */
export const newCode = () => `RC-${pick(5)}-${pick(5)}`;
