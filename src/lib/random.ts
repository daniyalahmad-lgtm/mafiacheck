export const secureRandomInt = (maxExclusive: number) => {
  if (maxExclusive <= 0) return 0;
  const uint32Max = 0xffffffff;
  const bucketSize = Math.floor(uint32Max / maxExclusive);
  const limit = bucketSize * maxExclusive;
  const array = new Uint32Array(1);
  let random = 0;

  do {
    crypto.getRandomValues(array);
    [random] = array;
  } while (random >= limit);

  return random % maxExclusive;
};

export const secureShuffle = <T,>(source: T[]) => {
  const output = [...source];
  for (let i = output.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    [output[i], output[j]] = [output[j], output[i]];
  }
  return output;
};

export const createRoomCode = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[secureRandomInt(alphabet.length)];
  }
  return code;
};

