const REPOSITORY = 'https://github.com/Investorquab/Within-two';

export const LINKS = {
  site: 'https://withintwo.vercel.app',
  code: REPOSITORY,
  issues: `${REPOSITORY}/issues`,
  runFromCode: `${REPOSITORY}#run-it-from-the-code`,
  installer: `${REPOSITORY}/releases/latest/download/Within-Two-Setup.exe`,
  presage: 'https://physiology.presagetech.com/',
  challenge: 'https://dev.to/challenges/presage-2026-12-09',
  handbook: 'https://www.credentia.com/storage/resources/northern-ca.-handbook-april-2024.pdf',
  study: 'https://doi.org/10.1111/jocn.13861',
  textbook: 'https://opentextbc.ca/hcalabtheoryandpractice/chapter/respiration/',
} as const;

/** A file in the repository. */
export const source = (file: string) => `${REPOSITORY}/blob/main/${file}`;

/** The guide in the repository. */
export const GUIDE = source('docs/guide.md');

/** Whether the repository and the installer are public yet. Until then the page doesn't offer them. */
export const RELEASED = false;
