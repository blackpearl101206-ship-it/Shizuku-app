export const OWNER_PASSWORD = 'Owner12345##';

export function verifyOwnerPassword(input: string): boolean {
  return input === OWNER_PASSWORD;
}
