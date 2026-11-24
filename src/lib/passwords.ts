// Temporary passwords an admin can read out or text to a colleague: two farm
// words and four digits, e.g. "Grange-4821-Verger". 32 × 10 000 × 32 ≈ 10
// million combinations (about 23 bits): weak for a lasting password, enough
// for one that only lives until the colleague's first sign-in, where the app
// makes them choose their own.

const WORDS = [
    'Prairie', 'Grange', 'Silo', 'Verger', 'Sillon', 'Recolte', 'Tracteur', 'Paturage',
    'Boise', 'Ruisseau', 'Semence', 'Fourrage', 'Etable', 'Moisson', 'Erable', 'Luzerne',
    'Avoine', 'Orge', 'Canola', 'Soya', 'Mais', 'Trefle', 'Rucher', 'Bergerie',
    'Laiterie', 'Jachere', 'Rigole', 'Cloture', 'Fenil', 'Charrue', 'Herse', 'Javelle',
];

const randomIndex = (size: number) => {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % size;
};

export const generateTemporaryPassword = () => {
    const digits = String(randomIndex(10_000)).padStart(4, '0');
    return `${WORDS[randomIndex(WORDS.length)]}-${digits}-${WORDS[randomIndex(WORDS.length)]}`;
};

export const MIN_PASSWORD_LENGTH = 10;
