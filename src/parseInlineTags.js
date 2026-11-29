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

  const prefixedTextPattern = /(?:\[(?<text>(?:[^\\\]]|\\[\s\S])+)\])\{@(?<tag>[^\}\s]+)\s?(?<namepathOrURL>[^\}\s\|]*)\}/gvd;
  // The pattern used to match for text after tag uses a negative lookbehind
  // on the ']' char to avoid matching the prefixed case too.
  // Each run of whitespace is matched once (a lookahead with a backreference
  // works as an atomic group), as otherwise an unclosed `{@tag` followed by
  // a long run of whitespace makes the match try every split of the run
  // between the whitespace parts, which takes cubic time.
  const suffixedAfterPattern = /(?<!\])\{@(?<tag>[^\}\s]+)(?=(?<ws1>\s?))\k<ws1>(?<namepathOrURL>[^\}\s\|]*)(?=(?<ws2>\s*))\k<ws2>(?<separator>[\s\|])?(?=(?<ws3>\s*))\k<ws3>(?<text>(?:[^\\\}]|\\[\s\S])*)\}/gvd;

  const matches = [
    ...description.matchAll(prefixedTextPattern),
    ...description.matchAll(suffixedAfterPattern)
  ];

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
     */ (tag).inlineTags = parseDescription(tag.description);
  }
  return (
    /**
     * @type {import('./index.js').JsdocBlockWithInline}
     */ (block)
  );
}
