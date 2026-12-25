import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const keyLength = 64;
const cost = 32_768;
const blockSize = 8;
const parallelization = 1;
const maxMemory = 64 * 1024 * 1024;
const saltLength = 16;

function deriveKey(password: string, salt: Buffer, N: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      keyLength,
      { N, r: blockSize, p: parallelization, maxmem: maxMemory },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      },
    );
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(saltLength);
  const derivedKey = await deriveKey(password, salt, cost);

  return [
    "scrypt",
    cost,
    blockSize,
    parallelization,
    salt.toString("hex"),
    derivedKey.toString("hex"),
  ].join("$");
}

export async function verifyPassword(password: string, storedHash: string) {
  const parts = storedHash.split("$");
  if (parts.length !== 6) return false;

  const [
    algorithm,
    storedCost,
    storedBlockSize,
    storedParallelization,
    saltHex,
    keyHex,
  ] = parts;

  if (
    algorithm !== "scrypt" ||
    storedCost !== String(cost) ||
    storedBlockSize !== String(blockSize) ||
    storedParallelization !== String(parallelization) ||
    !saltHex ||
    !/^[a-f\d]{32}$/i.test(saltHex) ||
    !keyHex ||
    !/^[a-f\d]{128}$/i.test(keyHex)
  ) {
    return false;
  }

  const expectedKey = Buffer.from(keyHex, "hex");
  const actualKey = await deriveKey(password, Buffer.from(saltHex, "hex"), cost);

  return timingSafeEqual(actualKey, expectedKey);
}
