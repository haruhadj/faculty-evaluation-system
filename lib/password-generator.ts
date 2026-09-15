const characterSets = {
  lowercase: "abcdefghijkmnopqrstuvwxyz",
  uppercase: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  numbers: "23456789",
  symbols: "!@#$%&*?",
};

const allCharacters = Object.values(characterSets).join("");

function randomIndex(maximum: number) {
  const values = new Uint32Array(1);
  globalThis.crypto.getRandomValues(values);
  return values[0] % maximum;
}

/** Creates a temporary password that meets the server's minimum length. */
export function generateTemporaryPassword(length = 16) {
  if (length < 8) {
    throw new Error("Temporary passwords must be at least 8 characters long.");
  }

  const password = [
    characterSets.lowercase[randomIndex(characterSets.lowercase.length)],
    characterSets.uppercase[randomIndex(characterSets.uppercase.length)],
    characterSets.numbers[randomIndex(characterSets.numbers.length)],
    characterSets.symbols[randomIndex(characterSets.symbols.length)],
  ];

  while (password.length < length) {
    password.push(allCharacters[randomIndex(allCharacters.length)]);
  }

  for (let index = password.length - 1; index > 0; index -= 1) {
    const swapIndex = randomIndex(index + 1);
    [password[index], password[swapIndex]] = [
      password[swapIndex],
      password[index],
    ];
  }

  return password.join("");
}
