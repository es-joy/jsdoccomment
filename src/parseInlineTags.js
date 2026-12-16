import {decodeInlineTagText} from './inlineTagEscapes.js';

/**
 * @param {RegExpMatchArray & {
 *   indices: {
 *     groups: {
 *       [key: string]: [number, number]
 *     }
 *   }
 *   groups: {[key: string]: string}
 * }} match An inline tag regexp match.
 * @returns {'pipe' | 'plain' | 'prefix' | 'space'}
 */
function determineFormat (match) {
  const {separator, text} = match.groups;
  const [, textEnd] = match.indices.groups.text;
  const [tagStart] = match.indices.groups.tag;
  if (!text) {
    return 'plain';
  }
  if (separator === '|') {
    return 'pipe';
  }
  return textEnd < tagStart ? 'prefix' : 'space';
}

/**
 * @param {string} description
 * @param {number} idx The index of a backtick
 * @returns {number} The index after its run of backticks
 */
function getRunEnd (description, idx) {
  let end = idx;
  while (description[end] === '`') {
    end++;
  }
  return end;
}

/**
 * @param {string} description
 * @param {number} from
 * @param {number} length
 * @returns {number} The index of the next run of exactly `length` backticks,
 *   or -1
 */
function findClosingRun (description, from, length) {
  let close = description.indexOf('`', from);
  while (close !== -1) {
    const closeEnd = getRunEnd(description, close);
    if (closeEnd - close === length) {
      return close;
    }
    close = description.indexOf('`', closeEnd);
  }
  return -1;
}

/**
 * The ranges of the Markdown code spans of a description (a fence is a code
 * span of three or more backticks); a run of backticks with no run of the
 * same length after it is not one.
 * @param {string} description
 * @returns {[number, number][]}
 */
function getCodeSpanRanges (description) {
  /** @type {[number, number][]} */
  const ranges = [];
  // A length with no closing run after one place has none after any later
  //   place either, so it is not looked for again (as otherwise many
  //   unclosed runs each scan the rest of the description, which takes
  //   quadratic time)
  /** @type {Set<number>} */
  const unclosedLengths = new Set();
  let idx = description.indexOf('`');
  while (idx !== -1) {
    // An escaped backtick (`\``) is text, not the start of a span
    if (description[idx - 1] === '\\') {
      idx = description.indexOf('`', idx + 1);
      continue;
    }
    const runEnd = getRunEnd(description, idx);
    const length = runEnd - idx;
    const close = unclosedLengths.has(length)
      ? -1
      : findClosingRun(description, runEnd, length);
    if (close === -1) {
      unclosedLengths.add(length);
      idx = description.indexOf('`', runEnd);
    } else {
      ranges.push([idx, close + length]);
      idx = description.indexOf('`', close + length);
    }
  }
  return ranges;
}

/**
 * Whether an index is inside one of the sorted, non-overlapping ranges: a
 *   binary search, as checking every range for every match takes quadratic
 *   time on a description with many inline tags and code spans.
 * @param {[number, number][]} ranges
 * @param {number} index
 * @returns {boolean}
 */
function isInCodeSpan (ranges, index) {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (ranges[mid][1] <= index) {
      low = mid + 1;
    } else {
      high = mid;
    }
  }
  return low < ranges.length && index >= ranges[low][0];
}

/**
 * Extracts inline tags from a description.
 * @param {string} description
 * @returns {import('./index.js').InlineTag[]} Array of inline tags from
 *   the description.
 */
function parseDescription (description) {
  /** @type {import('./index.js').InlineTag[]} */
  const result = [];

  // Both patterns need `{@`, so most descriptions are done here
  if (!description.includes('{@')) {
    return result;
  }

  // This could have been expressed in a single pattern,
  // but having two avoids a potentially exponential time regex.

  // Each part is matched once (a lookahead with a backreference works as an
  // atomic group), as otherwise an unclosed `{@tag` followed by a long run
  // of characters which several parts accept (such as letters or
  // whitespace) makes the match try every split of the run between those
  // parts, which takes cubic time.
  const prefixedTextPattern = /\[(?=(?<text>(?:[^\\\]]|\\[\s\S])+))\k<text>\]\{@(?=(?<tag>[^\}\s]+))\k<tag>(?=(?<ws1>\s?))\k<ws1>(?=(?<namepathOrURL>[^\}\s\|]*))\k<namepathOrURL>\}/gvd;
  // The pattern used to match for text after tag uses a negative lookbehind
  // on the ']' char to avoid matching the prefixed case too.
  const suffixedAfterPattern = /(?<!\])\{@(?=(?<tag>[^\}\s]+))\k<tag>(?=(?<ws1>\s?))\k<ws1>(?=(?<namepathOrURL>[^\}\s\|]*))\k<namepathOrURL>(?=(?<ws2>\s*))\k<ws2>(?<separator>[\s\|])?(?=(?<ws3>\s*))\k<ws3>(?=(?<text>(?:[^\\\}]|\\[\s\S])*))\k<text>\}/gvd;

  const codeSpanRanges = getCodeSpanRanges(description);

  // Not in code, such as `{@html x}` in Svelte or `{{@index}}` in Handlebars
  const matches = [
    ...description.matchAll(prefixedTextPattern),
    ...description.matchAll(suffixedAfterPattern)
  ].filter((match) => {
    return !isInCodeSpan(codeSpanRanges, /** @type {number} */ (match.index));
  });

  for (const mtch of matches) {
    const match = /**
                   * @type {RegExpMatchArray & {
                   *   indices: {
                   *     groups: {
                   *       [key: string]: [number, number]
                   *     }
                   *   }
                   *   groups: {[key: string]: string}
                   * }}
                   */ (
        mtch
      );
    const {tag, namepathOrURL, text} = match.groups;
    // `indices[0]` (the whole-match span) is always present for a successful
    // match under the `d` flag, though the type includes `undefined`.
    const [start, end] = /** @type {[number, number]} */ (match.indices[0]);
    const format = determineFormat(match);
    const decodedText = decodeInlineTagText(text, format);

    result.push({
      tag,
      namepathOrURL,
      text: decodedText,
      format,
      start,
      end
    });
  }

  return result;
}

/**
 * Splits the `{@ prefix}` from remaining `Spec.lines[].token.description`
 * into the `inlineTags` tokens, and populates `spec.inlineTags`
 * @param {import('comment-parser').Block} block
 * @returns {import('./index.js').JsdocBlockWithInline}
 */
export function parseInlineTags (block) {
  const inlineTags =
    /**
     * @type {(import('./commentParserToESTree.js').JsdocInlineTagNoType & {
     *   line?: import('./commentParserToESTree.js').Integer
     * })[]}
     */ (
      parseDescription(block.description)
    );

  /** @type {import('./index.js').JsdocBlockWithInline} */ (
    block
  ).inlineTags = inlineTags;

  for (const tag of block.tags) {
    /**
     * @type {import('./index.js').JsdocTagWithInline}
     */ (tag).inlineTags = tag.tag === 'example'
      // Code, not text with inline tags
      ? []
      : parseDescription(tag.description);
  }
  return (
    /**
     * @type {import('./index.js').JsdocBlockWithInline}
     */ (block)
  );
}
