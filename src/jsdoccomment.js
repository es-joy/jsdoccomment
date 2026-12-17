/* eslint-disable jsdoc/reject-any-type -- Todo */
/**
 * Obtained originally from {@link https://github.com/eslint/eslint/blob/master/lib/util/source-code.js#L313}.
 *
 * @license MIT
 */

/**
 * @typedef {import('eslint').AST.Token | import('estree').Comment | {
 *   type: import('eslint').AST.TokenType|"Line"|"Block"|"Shebang",
 *   range: [number, number],
 *   value: string
 * }} Token
 */

/**
 * @typedef {import('eslint').Rule.Node|
 *   import('@typescript-eslint/types').TSESTree.Node} ESLintOrTSNode
 */

/**
 * The type accepted in node parameter positions of the public comment-finding
 * helpers. It is deliberately looser than {@link ESLintOrTSNode}: callers pass
 * nodes typed against their own copy of `@typescript-eslint/types`, and when
 * that copy differs from the one resolved here the two `TSESTree` unions are
 * nominally distinct and, being large and recursive, can exceed the
 * type-checker's comparison depth. Requiring only `type` lets any AST node
 * through while the helpers narrow internally; return types keep the precise
 * {@link ESLintOrTSNode}.
 *
 * `ESLintOrTSNode` is deliberately *not* part of this union: including it makes
 * the checker relate arguments against the full recursive `TSESTree.Node` union
 * anyway, which is what overflows.
 * @typedef {{type: string}} ESLintOrTSNodeInput
 */

/**
 * @typedef {number} int
 */

/**
 * Checks if the given token is a comment token or not.
 *
 * @param {Token} token - The token to check.
 * @returns {boolean} `true` if the token is a comment token.
 */
const isCommentToken = (token) => {
  return ['Line', 'Block', 'Shebang'].includes(token.type);
};

/**
 * Checks if the given token is a JSDoc block (`/** ...`).
 *
 * @param {Token|import('estree').Comment} token - The token to check.
 * @returns {boolean} `true` if the token is a JSDoc block.
 */
const isJsdocBlock = (token) => {
  return token.type === 'Block' && (/^\*\s/v).test(token.value);
};

/**
 * @typedef {(
 *   ESLintOrTSNode|
 *   import('estree').Comment|
 *   import('eslint').Rule.Node & {declaration?: any, decorators?: any[]}
 * )} DecoratedNode
 */
/**
 * @param {DecoratedNode} node
 * @returns {import('@typescript-eslint/types').TSESTree.Decorator|undefined}
 */
const getDecorator = (node) => {
  /** @type {import('@typescript-eslint/types').TSESTree.Decorator|undefined} */
  // @ts-expect-error -- Loose checking for decorator presence across node kinds
  const declarationDecorator = node?.declaration?.decorators?.[0];

  // Only a decorator in front of the export (`@dec export class A {}`), not
  //   one after it (`export @dec class A {}`), where the comment is before
  //   `export`
  if (
    declarationDecorator &&
    declarationDecorator.range[0] < /** @type {[number, number]} */ (
      /** @type {import('eslint').Rule.Node} */ (node).range
    )[0]
  ) {
    return declarationDecorator;
  }

  // @ts-expect-error -- Loose checking
  return node?.decorators?.[0] ||
    // @ts-expect-error -- Loose checking
    node?.parent?.decorators?.[0];
};

/**
 * Check to see if it is a ES6 export declaration.
 *
 * @param {ESLintOrTSNode} astNode An AST node.
 * @returns {boolean} whether the given node represents an export declaration.
 * @private
 */
const looksLikeExport = function (astNode) {
  return [
    'ExportDefaultDeclaration',
    'ExportNamedDeclaration',
    'ExportAllDeclaration',
    'ExportSpecifier'
  ].includes(astNode.type);
};

/**
 * @param {ESLintOrTSNode} astNode
 * @returns {ESLintOrTSNode}
 */
const getTSFunctionComment = function (astNode) {
  const {parent} = astNode;
  /* v8 ignore next 3 -- Defensive: nodes are expected to have a parent */
  if (!parent) {
    return astNode;
  }
  const grandparent = parent.parent;
  /* v8 ignore next 3 -- Defensive: parent is expected to have a parent */
  if (!grandparent) {
    return astNode;
  }

  if (/** @type {ESLintOrTSNode} */ (parent).type !== 'TSTypeAnnotation') {
    if (
      parent.type === 'TSTypeAliasDeclaration' &&
      grandparent.type === 'ExportNamedDeclaration'
    ) {
      return grandparent;
    /* v8 ignore start -- Defensive: other node types not expected here */
    }
    return astNode;
    /* v8 ignore stop -- End of defensive fallback */
  }

  const greatGrandparent = grandparent.parent;
  const greatGreatGrandparent = greatGrandparent && greatGrandparent.parent;

  switch (/** @type {ESLintOrTSNode} */ (grandparent).type) {
  // @ts-expect-error -- For `ClassProperty`.
  case 'PropertyDefinition': case 'ClassProperty':
  case 'TSDeclareFunction':
  case 'TSMethodSignature':
  case 'TSPropertySignature':
    return grandparent;
  case 'ArrowFunctionExpression':
    // eslint-disable-next-line @stylistic/max-len -- Long
    /* v8 ignore next 3 -- Defensive: arrow functions are expected to be nested */
    if (!greatGrandparent) {
      return astNode;
    }

    if (
      greatGrandparent.type === 'VariableDeclarator'

    // && greatGreatGrandparent.parent.type === 'VariableDeclaration'
    ) {
      /* v8 ignore next 3 -- Defensive: missing ancestors are not expected */
      return !greatGreatGrandparent || !greatGreatGrandparent.parent
        ? astNode
        : greatGreatGrandparent.parent;
    /* v8 ignore start -- Defensive: other parent types not expected here */
    }
    return astNode;
    /* v8 ignore stop -- End of defensive fallback */
  case 'FunctionExpression':
    // eslint-disable-next-line @stylistic/max-len -- Long
    /* v8 ignore next 3 -- Defensive: function expressions are expected to be nested */
    if (!greatGreatGrandparent) {
      return astNode;
    }
    if (greatGrandparent.type === 'MethodDefinition') {
      return greatGrandparent;
    }

  // Fallthrough
  default:
    // eslint-disable-next-line @stylistic/max-len -- Long
    /* v8 ignore next 3 -- Defensive: other grandparent types not expected here */
    if (grandparent.type !== 'Identifier') {
      return astNode;
    }
  }

  /* v8 ignore next 3 -- Defensive: ancestor is expected to exist */
  if (!greatGreatGrandparent) {
    return astNode;
  }

  switch (greatGrandparent.type) {
  case 'ArrowFunctionExpression':
    return greatGreatGrandparent.type === 'VariableDeclarator' &&
      greatGreatGrandparent.parent.type === 'VariableDeclaration'
      ? greatGreatGrandparent.parent
      : astNode;
  case 'FunctionDeclaration':
    return greatGrandparent;
  case 'VariableDeclarator':
    // eslint-disable-next-line @stylistic/max-len -- Long
    /* v8 ignore next -- Else branch (non-declaration) not expected for variable declarators */
    if (greatGreatGrandparent.type === 'VariableDeclaration') {
      return greatGreatGrandparent;
    }
    /* v8 ignore next 2 -- Defensive fallthrough to default */
    // Fallthrough
  default:
    /* v8 ignore next 3 -- Defensive default; unreachable in practice */
    return astNode;
  }
};

const invokedExpression = new Set(
  ['CallExpression', 'OptionalCallExpression', 'NewExpression']
);
const allowableCommentNode = new Set([
  'AssignmentPattern',
  'VariableDeclaration',
  'ExpressionStatement',
  'MethodDefinition',
  'Property',
  'ObjectProperty',
  'ClassProperty',
  'PropertyDefinition',
  'AccessorProperty',
  'TSAbstractMethodDefinition',
  'TSAbstractPropertyDefinition',
  'TSAbstractAccessorProperty',
  'ExportDefaultDeclaration',
  'ReturnStatement'
]);

/**
 * Containers of items (e.g., `[() => {}]`, the functions in a template
 * literal of styled-components, a JSX attribute value or child, or the
 * members of a class or namespace), whose comment does not document the
 * functions within them.
 */
const itemContainers = new Set([
  'ArrayExpression',
  'BlockStatement',
  'ClassBody',
  'JSXExpressionContainer',
  'StaticBlock',
  'TemplateLiteral',
  'TSModuleBlock'
]);

/**
 * @typedef {{
 *   maxLines: int,
 *   minLines: int,
 *   skipInvokedExpressionsForCommentFinding?: boolean,
 *   [name: string]: any
 * }} Settings
 */

/**
 * Where a climb from a parent stops, for each file and parent node.
 * @type {WeakMap<import('eslint').SourceCode, WeakMap<object, {
 *   found?: ESLintOrTSNode,
 *   jsxAttribute?: ESLintOrTSNode
 * }>>}
 */
const climbCache = new WeakMap();

/**
 * Climbs from a function's parent to the node a comment before it would
 *   document: one with a comment before it, a function, or an allowable
 *   comment node (`found`); the JSX attribute holding the function, when a
 *   comment is before it (`jsxAttribute`); or neither, at an item container
 *   or the top. Where a climb stops only depends on the parent it starts
 *   from, so it is kept for every parent passed on the way, and each parent
 *   is climbed over once per file (as otherwise the many functions of one
 *   expression each climb over the same parents, which takes quadratic time).
 * @param {ESLintOrTSNode} start
 * @param {import('eslint').SourceCode} sourceCode
 * @returns {{found?: ESLintOrTSNode, jsxAttribute?: ESLintOrTSNode}}
 */
const climbToCommentable = (start, sourceCode) => {
  let byNode = climbCache.get(sourceCode);
  if (!byNode) {
    byNode = new WeakMap();
    climbCache.set(sourceCode, byNode);
  }

  /** @type {ESLintOrTSNode[]} */
  const visited = [];
  /** @type {ESLintOrTSNode|undefined} */
  let parent = start;
  /** @type {{found?: ESLintOrTSNode, jsxAttribute?: ESLintOrTSNode}} */
  let outcome = {};
  while (parent) {
    const cached = byNode.get(parent);
    if (cached) {
      outcome = cached;
      break;
    }
    visited.push(parent);
    if (
      sourceCode.getCommentsBefore(
        /** @type {import('eslint').Rule.Node} */
        (parent)
      ).length ||
      (/Function/v).test(parent.type) ||
      allowableCommentNode.has(parent.type)
    ) {
      outcome = {found: parent};
      break;
    }
    if (itemContainers.has(parent.type)) {
      // A comment before a JSX attribute is for the function in its value
      if (
        parent.type === 'JSXExpressionContainer' &&
        parent.parent?.type === 'JSXAttribute' &&
        sourceCode.getCommentsBefore(
          /** @type {import('eslint').Rule.Node} */
          (/** @type {unknown} */ (parent.parent))
        ).length
      ) {
        outcome = {
          jsxAttribute: /** @type {ESLintOrTSNode} */ (parent.parent)
        };
      }
      break;
    }
    parent = /** @type {ESLintOrTSNode|undefined} */ (
      parent.parent ?? undefined
    );
  }

  for (const node of visited) {
    byNode.set(node, outcome);
  }
  return outcome;
};

/**
 * Reduces the provided node to the appropriate node for evaluating
 * JSDoc comment status.
 *
 * @param {ESLintOrTSNodeInput} nodeInput An AST node.
 * @param {import('eslint').SourceCode} sourceCode The ESLint SourceCode.
 * @param {Settings} [settings]
 * @returns {ESLintOrTSNode} The AST node that
 *   can be evaluated for appropriate JSDoc comments.
 */
const getReducedASTNode = function (nodeInput, sourceCode, settings) {
  const node = /** @type {ESLintOrTSNode} */ (nodeInput);
  let {parent} = node;
  switch (node.type) {
  case 'TSFunctionType':
    return getTSFunctionComment(node);
  case 'TSInterfaceDeclaration':
  case 'TSTypeAliasDeclaration':
  case 'TSEnumDeclaration':
  case 'TSModuleDeclaration':
  case 'ClassDeclaration':
  case 'FunctionDeclaration':
  case 'VariableDeclaration':
    // eslint-disable-next-line @stylistic/max-len -- Long
    /* v8 ignore next 3 -- Defensive: declarations are expected to have a parent */
    if (!parent) {
      return node;
    }
    return looksLikeExport(parent) ? parent : node;

  case 'TSDeclareFunction':
  case 'ClassExpression':
  case 'ObjectExpression':
  case 'ArrowFunctionExpression':
  case 'TSEmptyBodyFunctionExpression':
  case 'FunctionExpression':
    // eslint-disable-next-line @stylistic/max-len -- Long
    /* v8 ignore next 3 -- Defensive: function expressions are expected to have a parent */
    if (!parent) {
      return node;
    }
    if (
      !invokedExpression.has(parent.type) ||
      settings?.skipInvokedExpressionsForCommentFinding
    ) {
      /**
       * @type {ESLintOrTSNode|Token|null}
       */
      let token = node;
      do {
        token = sourceCode.getTokenBefore(
          /** @type {import('eslint').Rule.Node|import('eslint').AST.Token} */ (
            token
          ),
          {includeComments: true}
        );
      } while (token && token.type === 'Punctuator' && token.value === '(');
      if (token && token.type === 'Block') {
        return node;
      }

      if (sourceCode.getCommentsBefore(
        /** @type {import('eslint').Rule.Node} */
        (node)
      ).length) {
        return node;
      }

      const climbed = climbToCommentable(parent, sourceCode);
      if (climbed.jsxAttribute) {
        return climbed.jsxAttribute;
      }
      parent = climbed.found;
      if (parent && parent.type !== 'FunctionDeclaration' &&
        parent.type !== 'Program'
      ) {
        return parent.parent &&
          parent.parent.type === 'ExportNamedDeclaration'
          ? parent.parent
          : parent;
      }
    }

    return node;

  default:
    return node;
  }
};

/**
 * Checks for the presence of a JSDoc comment for the given node and returns it.
 *
 * @param {ESLintOrTSNodeInput} astNode The AST node to get
 *   the comment for.
 * @param {import('eslint').SourceCode} sourceCode
 * @param {{maxLines: int, minLines: int, [name: string]: any}} settings
 * @param {{nonJSDoc?: boolean}} [opts]
 * @returns {Token|null} The Block comment token containing the JSDoc comment
 *    for the given node or null if not found.
 */
const findJSDocCommentUncached = (
  astNode, sourceCode, settings, opts = {}
) => {
  const {nonJSDoc} = opts;
  const {minLines, maxLines} = settings;

  /** @type {ESLintOrTSNode|import('estree').Comment} */
  let currentNode = /** @type {ESLintOrTSNode} */ (astNode);
  let tokenBefore = null;
  let parenthesisToken = null;

  while (currentNode) {
    const decorator = getDecorator(currentNode);
    // A decorator after `export` (`export @dec class A {}`) does not stand
    //   in front of the export declaration, so the comment is before `export`
    if (
      decorator &&
      decorator.range[0] < /** @type {[number, number]} */ (
        currentNode.range
      )[0]
    ) {
      const dec = /** @type {unknown} */ (decorator);
      currentNode = /** @type {import('eslint').Rule.Node} */ (dec);
    }
    tokenBefore = sourceCode.getTokenBefore(
      /** @type {import('eslint').Rule.Node} */
      (currentNode),
      {includeComments: true}
    );
    if (
      tokenBefore && tokenBefore.type === 'Punctuator' &&
      tokenBefore.value === '('
    ) {
      parenthesisToken = tokenBefore;
      [tokenBefore] = sourceCode.getTokensBefore(
        /** @type {import('eslint').Rule.Node} */
        (currentNode),
        {
          count: 2,
          includeComments: true
        }
      );
    }
    if (!tokenBefore || !isCommentToken(tokenBefore)) {
      return null;
    }
    // A JSDoc may be before other comments (e.g., `// eslint-disable` or
    //   `/* istanbul ignore next */`)
    if (!nonJSDoc && !isJsdocBlock(tokenBefore)) {
      // A comment further from the code than `maxLines` (e.g., a
      //   `/* global x */` after a file header, then a blank line) does not
      //   connect the code to a JSDoc above it
      if (
        /** @type {import('eslint').AST.SourceLocation} */ (
          (parenthesisToken ?? currentNode).loc
        ).start.line -
        /** @type {import('eslint').AST.SourceLocation} */ (
          tokenBefore.loc
        ).end.line > maxLines
      ) {
        return null;
      }
      currentNode = /** @type {import('estree').Comment} */ (tokenBefore);
      // The distance is now measured from this comment
      parenthesisToken = null;
      continue;
    }
    break;
  }

  // eslint-disable-next-line @stylistic/max-len -- Long
  /* v8 ignore next 3 -- Defensive: tokens and locations are expected to exist */
  if (!tokenBefore || !currentNode.loc || !tokenBefore.loc) {
    return null;
  }

  // A comment after code on its line (`doSomething(); // done`) belongs to
  //   that code, not to the node after it
  if (nonJSDoc) {
    const tokenBeforeComment = sourceCode.getTokenBefore(tokenBefore, {
      includeComments: true
    });
    if (
      tokenBeforeComment &&
      /** @type {import('eslint').AST.SourceLocation} */ (
        tokenBeforeComment.loc
      ).end.line === tokenBefore.loc.start.line
    ) {
      return null;
    }
  }

  // From the `(` before the code, if any, to the comment
  const codeStartLine = /** @type {import('eslint').AST.SourceLocation} */ (
    (parenthesisToken ?? currentNode).loc
  ).start.line;

  return (
    (nonJSDoc && (tokenBefore.type !== 'Block' ||
        !(/^\*\s/v).test(tokenBefore.value))) ||
      (!nonJSDoc && tokenBefore.type === 'Block' &&
      (/^\*\s/v).test(tokenBefore.value))
  ) &&
    codeStartLine - tokenBefore.loc.end.line >= minLines &&
    codeStartLine - tokenBefore.loc.end.line <= maxLines
    ? tokenBefore
    : null;
};

/**
 * The results of `findJSDocComment`, for each file, node, `minLines`,
 *   `maxLines` and `nonJSDoc`.
 * @type {WeakMap<import('eslint').SourceCode,
 *   WeakMap<object, Map<number, Map<number, Map<boolean, Token|null>>>>>}
 */
const findJSDocCommentCache = new WeakMap();

/**
 * Checks for the presence of a JSDoc comment for the given node and returns it.
 *
 * The result only depends on the node, the file's tokens and the settings, and
 *   many nodes (such as the arrows of one expression) reduce to the same node,
 *   so its comments are walked once (as otherwise a file of such nodes and
 *   comments takes quadratic time).
 * @param {ESLintOrTSNodeInput} astNode The AST node to get
 *   the comment for.
 * @param {import('eslint').SourceCode} sourceCode
 * @param {{maxLines: int, minLines: int, [name: string]: any}} settings
 * @param {{nonJSDoc?: boolean}} [opts]
 * @returns {Token|null} The Block comment token containing the JSDoc comment
 *    for the given node or null if not found.
 */
const findJSDocComment = (astNode, sourceCode, settings, opts = {}) => {
  let byNode = findJSDocCommentCache.get(sourceCode);
  if (!byNode) {
    byNode = new WeakMap();
    findJSDocCommentCache.set(sourceCode, byNode);
  }
  let byMinLines = byNode.get(astNode);
  if (!byMinLines) {
    byMinLines = new Map();
    byNode.set(astNode, byMinLines);
  }
  let byMaxLines = byMinLines.get(settings.minLines);
  if (!byMaxLines) {
    byMaxLines = new Map();
    byMinLines.set(settings.minLines, byMaxLines);
  }
  let byNonJSDoc = byMaxLines.get(settings.maxLines);
  if (!byNonJSDoc) {
    byNonJSDoc = new Map();
    byMaxLines.set(settings.maxLines, byNonJSDoc);
  }
  const nonJSDoc = Boolean(opts.nonJSDoc);
  if (!byNonJSDoc.has(nonJSDoc)) {
    byNonJSDoc.set(
      nonJSDoc, findJSDocCommentUncached(astNode, sourceCode, settings, opts)
    );
  }
  return /** @type {Token|null} */ (byNonJSDoc.get(nonJSDoc));
};

const overloadMethodNode = new Set([
  'MethodDefinition',
  'TSAbstractMethodDefinition'
]);

/**
 * @param {ESLintOrTSNode|null|undefined} node
 * @returns {ESLintOrTSNode[]|undefined}
 */
const getOverloadStatementSiblings = (node) => {
  if (
    node &&
    // eslint-disable-next-line @stylistic/max-len -- Long
    // eslint-disable-next-line unicorn/prefer-includes-over-repeated-comparisons -- TS
    (node.type === 'BlockStatement' ||
      node.type === 'Program' ||
      node.type === 'StaticBlock' ||
      node.type === 'TSModuleBlock')
  ) {
    return /** @type {ESLintOrTSNode[]} */ (node.body);
  }

  return undefined;
};

/**
 * The name of a method key; a string literal (`'foo'(): void`) names the
 *   same method as an identifier (`foo(): void`).
 * @param {{type?: string, name?: string, value?: unknown}|undefined} key
 * @returns {string|undefined}
 */
const getMethodKeyName = (key) => {
  return key?.type === 'Literal' ? String(key.value) : key?.name;
};

/**
 * @param {ESLintOrTSNode} node
 * @returns {{
 *   bodyless: boolean,
 *   kind: string,
 *   name: string,
 *   static: boolean
 * }|null}
 */
const getMethodOverloadInfo = (node) => {
  /* v8 ignore next 3 -- Defensive */
  if (!overloadMethodNode.has(node.type)) {
    return null;
  }

  /**
   * @type {{
   *   computed?: boolean,
   *   key?: {type?: string, name?: string, value?: unknown},
   *   kind?: string,
   *   static?: boolean,
   *   value?: {type?: string}
   * }}
   */
  // @ts-expect-error -- Loose method-shape check after node.type guard.
  const method = node;
  const name = getMethodKeyName(method.key);
  if (!name ||
    method.computed ||
    !method.kind ||
    !['method', 'constructor'].includes(/** @type {string} */ (method.kind))
  ) {
    return null;
  }

  return {
    bodyless: node.type === 'TSAbstractMethodDefinition' ||
      method.value?.type === 'TSEmptyBodyFunctionExpression',
    kind: method.kind,
    name,
    static: Boolean(method.static)
  };
};

/**
 * @param {ESLintOrTSNode} node
 * @param {ESLintOrTSNode} prevSibling
 * @returns {boolean}
 */
const isMatchingMethodOverloadSibling = (node, prevSibling) => {
  const current = getMethodOverloadInfo(node);
  const previous = getMethodOverloadInfo(prevSibling);

  return Boolean(
    current &&
    previous?.bodyless &&
    previous.name === current.name &&
    previous.kind === current.kind &&
    previous.static === current.static
  );
};

/**
 * @param {ESLintOrTSNode} node
 * @returns {string|undefined}
 */
const getCurrentOverloadName = (node) => {
  if (node.type === 'TSDeclareFunction' ||
    node.type === 'FunctionDeclaration') {
    return /** @type {{id?: {name?: string}}} */ (node).id?.name;
  }

  if (node.type === 'ExportNamedDeclaration' ||
    node.type === 'ExportDefaultDeclaration'
  ) {
    const {declaration} =
      /** @type {{declaration?: {type?: string, id?: {name?: string}}}} */ (
        node
      );
    if (declaration?.type === 'FunctionDeclaration' ||
      declaration?.type === 'TSDeclareFunction') {
      // An anonymous `export default function` has one name
      return declaration.id?.name ?? 'default';
    }
  }

  if (overloadMethodNode.has(node.type)) {
    const method =
      /**
       * @type {{
       *   computed?: boolean,
       *   key?: {type?: string, name?: string, value?: unknown}
       * }}
       */ (node);
    if (!method.computed) {
      return getMethodKeyName(method.key);
    }
  }

  return undefined;
};

/**
 * @param {ESLintOrTSNode} node
 * @returns {string|undefined}
 */
const getPreviousOverloadName = (node) => {
  if (node.type === 'TSDeclareFunction') {
    return /** @type {{id?: {name?: string}}} */ (node).id?.name;
  }

  if (node.type === 'ExportNamedDeclaration' ||
    node.type === 'ExportDefaultDeclaration'
  ) {
    const {declaration} =
      /** @type {{declaration?: {type?: string, id?: {name?: string}}}} */ (
        node
      );
    if (declaration?.type === 'TSDeclareFunction') {
      // An anonymous `export default function` has one name
      return declaration.id?.name ?? 'default';
    }
  }

  if (overloadMethodNode.has(node.type)) {
    const method =
      /**
       * @type {{
       *   computed?: boolean,
       *   key?: {type?: string, name?: string, value?: unknown}
       * }}
       */ (node);
    if (!method.computed) {
      return getMethodKeyName(method.key);
    }
  }

  return undefined;
};

/**
 * @param {ESLintOrTSNode} node
 * @returns {ESLintOrTSNode|null}
 */
const getPreviousOverloadSibling = (node) => {
  const {parent} = node;
  let childNode = node;
  /** @type {ESLintOrTSNode[]|undefined} */
  let siblings;

  if (
    overloadMethodNode.has(node.type) &&
    parent?.type === 'ClassBody'
  ) {
    siblings = /** @type {ESLintOrTSNode[]} */ (parent.body);
  } else if (parent?.type === 'ExportNamedDeclaration') {
    childNode = parent;
    siblings = getOverloadStatementSiblings(parent.parent);
  } else {
    siblings = getOverloadStatementSiblings(parent);
  }

  if (!siblings) {
    return null;
  }

  const idx = siblings.indexOf(childNode);
  return idx > 0 ? siblings[idx - 1] : null;
};

/**
 * Retrieves the JSDoc comment for a given node.
 *
 * @param {import('eslint').SourceCode} sourceCode The ESLint SourceCode
 * @param {ESLintOrTSNodeInput} node The AST node to get
 *   the comment for.
 * @param {Settings} settings The settings in context
 * @param {{checkOverloads?: boolean}} [opts]
 * @returns {Token|null} The Block comment
 *   token containing the JSDoc comment for the given node or
 *   null if not found.
 * @public
 */
const getJSDocComment = function (sourceCode, node, settings, opts = {}) {
  // A loop over the earlier overloads, not a recursion, as thousands of
  //   overload signatures would otherwise overflow the stack
  let currentNode = node;
  for (;;) {
    const reducedNode = getReducedASTNode(currentNode, sourceCode, settings);
    const comment = findJSDocComment(reducedNode, sourceCode, settings);

    if (comment || !opts.checkOverloads) {
      return comment;
    }

    const functionName = getCurrentOverloadName(reducedNode);
    const prevSibling = getPreviousOverloadSibling(reducedNode);
    if (
      !prevSibling ||
      !functionName ||
      getPreviousOverloadName(prevSibling) !== functionName ||
      (
        overloadMethodNode.has(reducedNode.type) &&
        !isMatchingMethodOverloadSibling(reducedNode, prevSibling)
      )
    ) {
      return comment;
    }
    currentNode = prevSibling;
  }
};

/**
 * Retrieves the comment preceding a given node.
 *
 * @param {import('eslint').SourceCode} sourceCode The ESLint SourceCode
 * @param {ESLintOrTSNodeInput} node The AST node to get
 *   the comment for.
 * @param {{maxLines: int, minLines: int, [name: string]: any}} settings The
 *   settings in context
 * @returns {Token|null} The Block comment
 *   token containing the JSDoc comment for the given node or
 *   null if not found.
 * @public
 */
const getNonJsdocComment = function (sourceCode, node, settings) {
  const reducedNode = getReducedASTNode(node, sourceCode, settings);

  return findJSDocComment(reducedNode, sourceCode, settings, {
    nonJSDoc: true
  });
};

/**
 * @param {ESLintOrTSNode|import('eslint').AST.Token|
 *   import('estree').Comment
 * } nodeA The AST node or token to compare
 * @param {ESLintOrTSNode|import('eslint').AST.Token|
 *   import('estree').Comment} nodeB The
 *   AST node or token to compare
 */
const compareLocEndToStart = (nodeA, nodeB) => {
  // eslint-disable-next-line @stylistic/max-len -- Long
  /* v8 ignore next -- Defensive: fallback only for nodes lacking location info */
  return (nodeA.loc?.end.line ?? 0) === (nodeB.loc?.start.line ?? 0);
};

/**
 * Checks for the presence of a comment following the given node and
 * returns it.
 *
 * This method is experimental.
 *
 * @param {import('eslint').SourceCode} sourceCode
 * @param {ESLintOrTSNodeInput} astNodeInput The AST node to get
 *   the comment for.
 * @returns {Token|null} The comment token containing the comment
 *    for the given node or null if not found.
 */
const getFollowingComment = function (sourceCode, astNodeInput) {
  const astNode = /** @type {ESLintOrTSNode} */ (astNodeInput);
  /**
   * @param {ESLintOrTSNode} node The
   *   AST node to get the comment for.
   */
  const getTokensAfterIgnoringSemis = (node) => {
    let tokenAfter = sourceCode.getTokenAfter(
      /** @type {import('eslint').Rule.Node} */
      (node),
      {includeComments: true}
    );

    while (
      tokenAfter && tokenAfter.type === 'Punctuator' &&
      // tokenAfter.value === ')' // Don't apparently need to ignore
      tokenAfter.value === ';'
    ) {
      [tokenAfter] = sourceCode.getTokensAfter(tokenAfter, {
        includeComments: true
      });
    }
    return tokenAfter;
  };

  /**
   * @param {ESLintOrTSNode} node The
   *   AST node to get the comment for.
   */
  const tokenAfterIgnoringSemis = (node) => {
    // Skip the token search if the rest of the line has no comment start
    //   (`//`, `/*` or `<!--`)
    if (node.loc) {
      const {end} = node.loc;
      const line = sourceCode.lines[end.line - 1];
      if (
        !line.includes('/', end.column) &&
        !line.includes('<', end.column)
      ) {
        return null;
      }
    }

    const tokenAfter = getTokensAfterIgnoringSemis(node);
    return (
      tokenAfter &&
      isCommentToken(tokenAfter) &&
      compareLocEndToStart(node, tokenAfter)
    )
      ? tokenAfter
      : null;
  };

  let tokenAfter = tokenAfterIgnoringSemis(astNode);

  if (!tokenAfter) {
    switch (astNode.type) {
    case 'FunctionDeclaration':
      tokenAfter = tokenAfterIgnoringSemis(
        /** @type {ESLintOrTSNode} */
        (astNode.body)
      );
      break;
    case 'ExpressionStatement':
      tokenAfter = tokenAfterIgnoringSemis(
        /** @type {ESLintOrTSNode} */
        (astNode.expression)
      );
      break;

    /* v8 ignore next 3 -- Defensive: no other node types expected */
    default:
      break;
    }
  }

  return tokenAfter;
};

export {
  getReducedASTNode, getJSDocComment, getNonJsdocComment,
  getDecorator, findJSDocComment, getFollowingComment
};
