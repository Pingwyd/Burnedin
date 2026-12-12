/** A fresh random seed for each race, so the AI Racers do not repeat the same wander. */
export function freshSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0]!;
}
