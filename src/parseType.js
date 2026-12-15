import {
  parse as prattParse,
  tryParse as prattTryParse,
  visitorKeys
} from 'jsdoc-type-pratt-parser';

/**
 * Types nested deeper than this are rejected like a syntax error. Real types
 * stay far below it, while `jsdoc-type-pratt-parser` walks the tree (as in
 * `traverse` and `stringify`) recursively, so a type such as `a???...` with a
 * few thousand suffixes would overflow the stack in every later walk.
 */
const maxTypeDepth = 500;

/**
 * @param {import('jsdoc-type-pratt-parser').RootResult} result
 * @returns {import('jsdoc-type-pratt-parser').RootResult}
 */
const checkDepth = (result) => {
  /** @typedef {import('jsdoc-type-pratt-parser').NonRootResult} Node */
  /** @type {[Node, number][]} */
  const stack = [
    [result, 1]
  ];
  while (stack.length) {
    const [
      node, depth
    ] = /** @type {[Node, number]} */ (
      stack.pop()
    );
    if (depth > maxTypeDepth) {
      throw new Error(
        `The type is nested more than ${maxTypeDepth} levels deep`
      );
    }

    // A computed property's key is an ESTree node from the
    //   `computedPropertyParser` option (such as the `MemberExpression` of
    //   `[Symbol.dispose]`), which the type walk skips too
    const keys = visitorKeys[node.type] ?? [];
    for (const key of keys) {
      const value = /** @type {Record<string, unknown>} */ (
        /** @type {unknown} */ (node)
      )[key];
      const children = Array.isArray(value) ? value : [value];
      for (const child of children) {
        // Some keys, such as the key of an object field, hold a string
        if (child && typeof child === 'object') {
          stack.push([
            /** @type {Node} */ (child),
            depth + 1
          ]);
        }
      }
    }
  }

  return result;
};

/**
 * `jsdoc-type-pratt-parser`'s `parse`, which also rejects a type nested too
 * deeply to walk.
 * @type {typeof prattParse}
 */
const parse = (...args) => {
  return checkDepth(prattParse(...args));
};

/**
 * `jsdoc-type-pratt-parser`'s `tryParse`, which also rejects a type nested too
 * deeply to walk.
 * @type {typeof prattTryParse}
 */
const tryParse = (...args) => {
  return checkDepth(prattTryParse(...args));
};

export {parse, tryParse};
