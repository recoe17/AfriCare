import * as argon2 from "argon2";

/**
 * Password hashing using Argon2id.
 * Never log plaintext passwords or hashes.
 */
export async function hashPassword(plaintext: string): Promise<string> {
  return argon2.hash(plaintext, { type: argon2.argon2id });
}

export async function verifyPassword(
  passwordHash: string,
  plaintext: string,
): Promise<boolean> {
  try {
    return await argon2.verify(passwordHash, plaintext);
  } catch {
    return false;
  }
}
