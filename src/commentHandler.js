import esquery from 'esquery';

import {
  visitorKeys as jsdocTypePrattParserVisitorKeys
} from 'jsdoc-type-pratt-parser';

import {
  commentParserToESTree, jsdocVisitorKeys
} from './commentParserToESTree.js';

const visitorKeys = {
  ...jsdocTypePrattParserVisitorKeys,
  ...jsdocVisitorKeys
};

/**
 * Each selector is parsed once: a rule checks the same `comment` selector
 *   for every block of every file.
 * @type {Map<string, ReturnType<typeof esquery.parse>>}
 */
const parsedSelectors = new Map();

/**
 * @param {string} commentSelector
 * @returns {ReturnType<typeof esquery.parse>}
 */
const parseSelector = (commentSelector) => {
  let selector = parsedSelectors.get(commentSelector);
  if (!selector) {
    selector = esquery.parse(commentSelector);
    parsedSelectors.set(commentSelector, selector);
  }
  return selector;
};

/* eslint-disable jsdoc/reject-any-type -- Arbitrary settings */
/**
 * @param {{
 *   mode: import('jsdoc-type-pratt-parser').ParseMode,
 *   [key: string]: any
 * }} settings
 * @param {import('./commentParserToESTree.js').
 *   CommentParserToESTreeOptions} [commentParserToESTreeOptions]
 * @returns {import('./index.js').CommentHandler}
 */
const commentHandler = (settings, commentParserToESTreeOptions) => {
  /* eslint-enable jsdoc/reject-any-type -- Arbitrary settings */
  /**
   * @type {import('./index.js').CommentHandler}
   */
  return (commentSelector, jsdoc) => {
    const {mode} = settings;

    const selector = parseSelector(commentSelector);

    const ast = commentParserToESTree(
      jsdoc, mode, commentParserToESTreeOptions
    );

    const castAst = /** @type {unknown} */ (ast);

    return esquery.matches(/** @type {import('estree').Node} */ (
      castAst
    ), selector, undefined, {
      visitorKeys
    });
  };
};

export {commentHandler};
