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
 * The ranges of the Markdown tilde fences of a description: from a line
 * starting with three or more `~` (after up to three spaces) to the next line
 * of only at least as many `~`, or to the end.
 * @param {string} description
 * @returns {[number, number][]}
 */
function getTildeFenceRanges (description) {
  /** @type {[number, number][]} */
  const ranges = [];
  if (!description.includes('~~~')) {
    return ranges;
  }
  /** @type {{length: number, start: number}|null} */
  let open = null;
  for (const match of description.matchAll(
    /^ {0,3}(?<tildes>~{3,})(?<rest>[^\n]*)/gmv
  )) {
    const {rest, tildes} = /** @type {{rest: string, tildes: string}} */ (
      match.groups
    );
    if (!open) {
      open = {length: tildes.length, start: match.index};
    } else if (tildes.length >= open.length && !rest.trim()) {
      ranges.push([open.start, match.index + match[0].length]);
      open = null;
    }
  }
  if (open) {
    ranges.push([open.start, description.length]);
  }
  return ranges;
}

/**
 * The ranges of the Markdown code spans of a description (a fence is a code
 * span of three or more backticks, or a tilde fence); a run of backticks with
 * no run of the same length after it is not one. The ranges are in order and
 * do not overlap.
 * @param {string} description
 * @returns {[number, number][]}
 */
function getCodeSpanRanges (description) {
  const tildeFences = getTildeFenceRanges(description);
  /** @type {[number, number][]} */
  const ranges = [];
  let fenceIdx = 0;
  // A length with no closing run after one place has none after any later
  //   place either, so it is not looked for again (as otherwise many
  //   unclosed runs each scan the rest of the description, which takes
  //   quadratic time)
  /** @type {Set<number>} */
  const unclosedLengths = new Set();
  let idx = description.indexOf('`');
  while (idx !== -1) {
    // A backtick in a tilde fence is text
    while (fenceIdx < tildeFences.length && tildeFences[fenceIdx][1] <= idx) {
      fenceIdx++;
    }
    if (fenceIdx < tildeFences.length && tildeFences[fenceIdx][0] <= idx) {
      idx = description.indexOf('`', tildeFences[fenceIdx][1]);
      continue;
    }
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
  if (!tildeFences.length) {
    return ranges;
  }
  // In order, with a backtick span that runs into a fence joined to it
  /** @type {[number, number][]} */
  const merged = [];
  for (const range of [...ranges, ...tildeFences].sort((a, b) => {
    return a[0] - b[0];
  })) {
    const last = merged.at(-1);
    if (last && range[0] < last[1]) {
      last[1] = Math.max(last[1], range[1]);
    } else {
      merged.push([...range]);
    }
  }
  return merged;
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
    return !codeSpanRanges.some(([spanStart, spanEnd]) => {
      return /** @type {number} */ (match.index) >= spanStart &&
      /** @type {number} */ (match.index) < spanEnd;
    });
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
