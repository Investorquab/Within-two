import { recordings } from '@within-two/core/recording';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PAGES } from '../src/pages.tsx';
import { prerender } from '../src/prerender.tsx';
import { Minute } from '../src/Recorded.tsx';

/** Words that would turn practice into a health claim, or into a verdict on a person. */
const CLAIMS =
  /diagnos|disease|symptom|patient|healthy|normal|\b(high|low)\b|too (fast|slow)\b|\bpass(ed)?\b|\bfail|score|accura|clinical|proven/i;
const DENIAL = /\b(no|not|never|doesn't|don't)\b/i;

const sentences = (html: string): string[] =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<\/?(a|b|code|span)\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, '\n')
    .replaceAll('&#x27;', "'")
    .split(/\n|(?<=[.?!”]) /)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

describe('no health claims', () => {
  it.each(Object.keys(PAGES))('%s only uses those words to say no', (page) => {
    const all = sentences(prerender(page));
    expect(all.length).toBeGreaterThan(3);
    for (const sentence of all) if (CLAIMS.test(sentence)) expect(sentence).toMatch(DENIAL);
  });

  it('says nothing like it about any minute of the recordings either', () => {
    const all = recordings();
    all.forEach(({ starts }, which) => {
      for (let from = 0; from < starts; from += 4) {
        const html = renderToString(createElement(Minute, { recordings: all, which, from }));
        for (const sentence of sentences(html)) if (CLAIMS.test(sentence)) expect(sentence).toMatch(DENIAL);
      }
    });
  });

  it('would notice one', () => {
    const [claim = ''] = sentences('<p>Your breathing is <b>healthy</b>.</p>');
    expect(CLAIMS.test(claim) && !DENIAL.test(claim)).toBe(true);
  });
});
