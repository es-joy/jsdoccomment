import {
  generate
} from '@es-joy/escodegen';
import {
  commentParserToESTree,
  estreeToString,
  parseComment
} from '../src/index.js';

/* eslint-disable jsdoc/reject-any-type -- Testing */
/**
 * @typedef {any} BadArgument
 */
/* eslint-enable jsdoc/reject-any-type -- Testing */

/** @type {import('../src/commentParserToESTree.js').JsdocBlock} */
const singleLineWithTag = {
  type: 'JsdocBlock',
  delimiter: '/**',
  delimiterLineBreak: '',
  description: '',
  descriptionLines: [],
  initial: '',
  hasPreterminalDescription: 0,
  terminal: '*/',
  preterminalLineBreak: '',
  endLine: 0,
  lastDescriptionLine: 0,
  lineEnd: '',
  inlineTags: [],
  postDelimiter: ' ',
  tags: [
    {
      delimiter: '',
      description: '',
      descriptionLines: [],
      name: '',
      inlineTags: [],
      parsedType: {
        type: 'JsdocTypeName',
        value: 'string'
      },
      postDelimiter: '',
      postName: '',
      postTag: ' ',
      postType: ' ',
      tag: 'type',
      type: 'JsdocTag',
      rawType: 'string',
      initial: '',
      typeLines: [
        {
          delimiter: '',
          postDelimiter: '',
          rawType: 'string',
          initial: '',
          type: 'JsdocTypeLine'
        }
      ]
    }
  ]
};

/** @type {import('../src/commentParserToESTree.js').JsdocBlock} */
const jsdocBlock = {
  type: 'JsdocBlock',
  delimiter: '/**',
  delimiterLineBreak: '\n',
  description: '',
  descriptionLines: [],
  initial: '',
  hasPreterminalDescription: 0,
  terminal: '*/',
  preterminalLineBreak: '\n',
  endLine: 4,
  lastDescriptionLine: 1,
  lineEnd: '',
  postDelimiter: '',
  inlineTags: [],
  tags: [
    {
      delimiter: '*',
      description: 'multi-line\ndescription',
      descriptionLines: [
        {
          delimiter: '',
          description: '',
          postDelimiter: '',
          initial: '',
          type: 'JsdocDescriptionLine'
        },
        {
          delimiter: '*',
          description: 'multi-line',
          postDelimiter: ' ',
          initial: ' ',
          type: 'JsdocDescriptionLine'
        },
        {
          delimiter: '',
          description: 'description',
          postDelimiter: '',
          initial: ' ',
          type: 'JsdocDescriptionLine'
        }
      ],
      inlineTags: [],
      name: 'Some',
      parsedType: {
        type: 'JsdocTypeName',
        value: 'string'
      },
      postDelimiter: ' ',
      postName: '',
      postTag: ' ',
      postType: ' ',
      tag: 'param',
      type: 'JsdocTag',
      rawType: 'string',
      initial: ' ',
      typeLines: [
        {
          delimiter: '',
          postDelimiter: '',
          rawType: 'string',
          initial: '',
          type: 'JsdocTypeLine'
        }
      ]
    }
  ]
};

/** @type {import('../src/commentParserToESTree.js').JsdocBlock} */
const jsdocBlockMultilineDesc = {
  type: 'JsdocBlock',
  delimiter: '/**',
  delimiterLineBreak: '\n',
  description: '',
  descriptionLines: [
    {
      delimiter: '*',
      description: 'multi-line',
      postDelimiter: ' ',
      initial: ' ',
      type: 'JsdocDescriptionLine'
    },
    {
      delimiter: '*',
      description: 'description',
      postDelimiter: ' ',
      initial: ' ',
      type: 'JsdocDescriptionLine'
    }
  ],
  initial: '',
  hasPreterminalDescription: 0,
  inlineTags: [],
  terminal: '*/',
  preterminalLineBreak: '\n',
  endLine: 4,
  lastDescriptionLine: 1,
  lineEnd: '',
  postDelimiter: '',
  tags: [
    {
      delimiter: '*',
      description: 'multi-line\ndescription',
      descriptionLines: [
      ],
      inlineTags: [],
      name: 'Some',
      parsedType: {
        type: 'JsdocTypeName',
        value: 'string'
      },
      postDelimiter: ' ',
      postName: '',
      postTag: ' ',
      postType: ' ',
      tag: 'param',
      type: 'JsdocTag',
      rawType: 'string',
      initial: ' ',
      typeLines: [
        {
          delimiter: '',
          postDelimiter: '',
          rawType: 'string',
          initial: '',
          type: 'JsdocTypeLine'
        }
      ]
    }
  ]
};

/** @type {import('../src/commentParserToESTree.js').JsdocBlock} */
const jsdocBlockNoTags = {
  type: 'JsdocBlock',
  delimiter: '/**',
  delimiterLineBreak: '\n',
  description: 'test',
  descriptionLines: [
    {
      delimiter: '*',
      description: 'test',
      postDelimiter: ' ',
      initial: ' ',
      type: 'JsdocDescriptionLine'
    }
  ],
  initial: '',
  hasPreterminalDescription: 0,
  terminal: '*/',
  preterminalLineBreak: '\n',
  endLine: 2,
  lastDescriptionLine: 1,
  lineEnd: '',
  postDelimiter: '',
  inlineTags: [],
  tags: []
};

/** @type {import('../src/commentParserToESTree.js').JsdocBlock} */
const blockWithTagNameYetNoType = {
  delimiter: '/**',
  delimiterLineBreak: '\n',
  description: '',
  descriptionLines: [],
  initial: '',
  hasPreterminalDescription: 0,
  terminal: '*/',
  preterminalLineBreak: '\n',
  endLine: 2,
  lastDescriptionLine: 1,
  lineEnd: '',
  postDelimiter: '',
  inlineTags: [],
  tags: [
    {
      delimiter: '*',
      description: '',
      descriptionLines: [],
      inlineTags: [],
      name: 'TagNameNoType',
      parsedType: null,
      postDelimiter: ' ',
      postName: '',
      postTag: ' ',
      postType: '',
      rawType: '',
      initial: ' ',
      tag: 'param',
      type: 'JsdocTag',
      typeLines: []
    }
  ],
  type: 'JsdocBlock'
};

/** @type {import('../src/commentParserToESTree.js').JsdocBlock} */
const jsdocBlockEmptyTags = {
  ...structuredClone(jsdocBlockNoTags),
  tags: []
};

describe('`estreeToString`', function () {
  it(
    'handles stringifying block with multi-line block description',
    function () {
      const str = estreeToString(jsdocBlockMultilineDesc);
      expect(str).to.equal(`/**
 * multi-line
 * description
 * @param {string} Some
 */`);
    }
  );

  it('handles stringifying block with multi-line tag description', function () {
    const str = estreeToString(jsdocBlock);
    expect(str).to.equal(`/**
 * @param {string} Some
 * multi-line
 description
 */`);
  });

  it('handles stringifying single line', function () {
    const str = estreeToString(singleLineWithTag);
    expect(str).to.equal(`/** @type {string} */`);
  });

  it('handles stringifying block without tags', function () {
    const str = estreeToString(jsdocBlockNoTags);
    expect(str).to.equal(`/**
 * test
 */`);
  });

  it('handles stringifying block with missing `tags`', function () {
    const str = estreeToString(jsdocBlockEmptyTags);
    expect(str).to.equal(`/**
 * test
 */`);
  });

  it('handles stringifying block with tag name yet no type', function () {
    const str = estreeToString(blockWithTagNameYetNoType);
    expect(str).to.equal(`/**
 * @param TagNameNoType
 */`);
  });

  it(
    'handles multiline jsdoc comment with tag and ' +
      'multiline type (preserving multiline)',
    () => {
      const parsedComment = parseComment({
        value: `*
 * @typedef {{
 *   a: string;
 * }} SomeName
 *`
      });

      const ast = commentParserToESTree(parsedComment, 'typescript');
      const str = estreeToString(ast, {
        preferRawType: true
      });
      expect(str).to.equal(`/**
 * @typedef {{
 *   a: string;
 * }} SomeName
 */`);
    }
  );

  it(
    'handles `preferRawType` with no `typeLines`',
    () => {
      const parsedComment = parseComment({
        value: `*
 * @typedef SomeName
 `
      });

      const ast = commentParserToESTree(parsedComment, 'typescript');
      const str = estreeToString(ast, {
        preferRawType: true
      });
      expect(str).to.equal(`/**
 * @typedef SomeName
 */`);
    }
  );

  it(
    'handles single line with indent',
    () => {
      const parsedComment = parseComment({
        value: `* @type {SomeType} `
      }, ' '.repeat(4));

      const ast = commentParserToESTree(parsedComment, 'typescript');
      const str = estreeToString(ast);
      expect(str).to.equal(`    /** @type {SomeType} */`);
    }
  );

  it(
    'handles multiline jsdoc comment with tag and multiline type',
    () => {
      const parsedComment = parseComment({
        value: `*
 * @type {{
 *   a: string;
 * }} SomeName
 *`
      });

      const ast = commentParserToESTree(parsedComment, 'typescript');
      const str = estreeToString(ast);
      expect(str).to.equal(`/**
 * @type {{a: string}} SomeName
 */`);
    }
  );

  it('handles pipe inline tag', function () {
    /** @type {import('../src/commentParserToESTree.js').JsdocInlineTag} */
    const ast = {
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'something awesome!',
      format: 'pipe',
      type: 'JsdocInlineTag'
    };
    const str = estreeToString(ast);
    expect(str).to.equal('{@link Something|something awesome!}');
  });

  it('handles plain inline tag', function () {
    /** @type {import('../src/commentParserToESTree.js').JsdocInlineTag} */
    const ast = {
      tag: 'link',
      namepathOrURL: 'Something',
      text: '',
      format: 'plain',
      type: 'JsdocInlineTag'
    };
    const str = estreeToString(ast);
    expect(str).to.equal('{@link Something}');
  });

  it('handles space inline tag', function () {
    /** @type {import('../src/commentParserToESTree.js').JsdocInlineTag} */
    const ast = {
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'something awesome!',
      format: 'space',
      type: 'JsdocInlineTag'
    };
    const str = estreeToString(ast);
    expect(str).to.equal('{@link Something something awesome!}');
  });

  it('handles prefix inline tag', function () {
    /** @type {import('../src/commentParserToESTree.js').JsdocInlineTag} */
    const ast = {
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'something awesome!',
      format: 'prefix',
      type: 'JsdocInlineTag'
    };
    const str = estreeToString(ast);
    expect(str).to.equal('[something awesome!]{@link Something}');
  });

  it('escapes a brace in a pipe inline-tag label', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'a}b',
      format: 'pipe',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`{@link Something|a\}b}`);
  });

  it('escapes a brace in a space inline-tag label', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'a}b',
      format: 'space',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`{@link Something a\}b}`);
  });

  it('escapes a bracket in a prefix inline-tag label', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'a]b',
      format: 'prefix',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`[a\]b]{@link Something}`);
  });

  it('escapes a trailing backslash in a pipe inline-tag label', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: 'a\\',
      format: 'pipe',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`{@link Something|a\\}`);
  });

  it('escapes a backslash followed by a brace in a pipe label', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: String.raw`a\}b`,
      format: 'pipe',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`{@link Something|a\\\}b}`);
  });

  it('does not gain an escape for an unescaped backslash', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: String.raw`a\b`,
      format: 'pipe',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`{@link Something|a\b}`);
  });

  it('does not escape a brace in a prefix inline-tag label', function () {
    const str = estreeToString({
      tag: 'link',
      namepathOrURL: 'Something',
      text: String.raw`a\}b`,
      format: 'prefix',
      type: 'JsdocInlineTag'
    });
    expect(str).to.equal(String.raw`[a\}b]{@link Something}`);
  });

  it('round-trips inline-tag label escapes with minimal encoding', function () {
    const cases = [
      {
        source: String.raw`{@link url|a\}b}`,
        text: 'a}b'
      },
      {
        source: String.raw`[a\]b]{@link url}`,
        text: 'a]b'
      },
      {
        source: String.raw`{@link url|a\\}`,
        text: 'a\\'
      },
      {
        source: String.raw`{@link url|a\\\}b}`,
        text: String.raw`a\}b`
      },
      {
        source: String.raw`{@link url|a\\\b}`,
        text: String.raw`a\\b`
      },
      {
        source: String.raw`{@link url a\}b}`,
        text: 'a}b'
      },
      {
        source: String.raw`{@link url|a\b}`,
        text: String.raw`a\b`
      },
      {
        source: String.raw`{@link a\|b\|c}`,
        text: String.raw`b\|c`
      },
      {
        source: String.raw`[a\}b]{@link url}`,
        text: String.raw`a\}b`
      },
      {
        source: '{@link url}',
        text: ''
      }
    ];

    for (const {source, text} of cases) {
      const parsed = parseComment({value: `* ${source}`});
      const ast = commentParserToESTree(parsed, 'jsdoc');
      const [inlineTag] = ast.inlineTags;
      const parsedInlineTag =
        /** @type {import('../src/index.js').InlineTag} */ (
          parsed.inlineTags[0]
        );
      expect(inlineTag.text).to.equal(text);
      expect(estreeToString(inlineTag)).to.equal(
        parsed.description.slice(parsedInlineTag.start, parsedInlineTag.end)
      );
    }
  });

  it('documents superfluous-backslash normalization', function () {
    const source = String.raw`{@link url|a\\b}`;
    const parsed = parseComment({value: `* ${source}`});
    const ast = commentParserToESTree(parsed, 'jsdoc');
    const [inlineTag] = ast.inlineTags;

    // The one non-byte-identical round-trip class: a superfluous `\\`
    // before a non-special byte normalizes to `\`.
    expect(inlineTag.text).to.equal(String.raw`a\b`);
    expect(estreeToString(inlineTag)).to.equal(String.raw`{@link url|a\b}`);
  });

  it('throws upon encountering an unhandled node type', function () {
    expect(() => {
      estreeToString(/** @type {BadArgument} */ ({
        type: 'UnknownType'
      }));
    }).to.throw('Unhandled node type: UnknownType');
  });

  it('handles JsdocType / pratt type', function () {
    expect(estreeToString({
      type: 'JsdocTypeName',
      value: 'string'
    })).to.equal('{string}');
  });

  it('handles JsdocType / pratt type (preferRawType)', function () {
    expect(estreeToString({
      type: 'JsdocTypeName',
      value: 'string'
    }, {preferRawType: true})).to.equal('');
  });

  it('handles name on a separate line (no description lines)', function () {
    const str = estreeToString({
      type: 'JsdocBlock',
      delimiter: '/**',
      delimiterLineBreak: '\n',
      description: '',
      descriptionLines: [],
      initial: '',
      hasPreterminalDescription: 0,
      terminal: '*/',
      preterminalLineBreak: '\n',
      endLine: 2,
      lastDescriptionLine: 1,
      lineEnd: '',
      postDelimiter: '',
      inlineTags: [],
      tags: [
        {
          delimiter: '*',
          description: '',
          descriptionLines: [],
          inlineTags: [],
          name: 'Some',
          parsedType: null,
          postDelimiter: ' ',
          postName: '',
          postTag: '',
          postType: '',
          tag: 'param',
          type: 'JsdocTag',
          rawType: '',
          initial: ' ',
          typeLines: []
        }
      ]
    });
    expect(str).to.equal(`/**
 * @param
 * Some
 */`);
  });

  it('handles name on a separate line (with description lines)', function () {
    const str = estreeToString({
      type: 'JsdocBlock',
      delimiter: '/**',
      delimiterLineBreak: '\n',
      description: '',
      descriptionLines: [],
      initial: '',
      hasPreterminalDescription: 0,
      terminal: '*/',
      preterminalLineBreak: '\n',
      endLine: 3,
      lastDescriptionLine: 2,
      lineEnd: '',
      postDelimiter: '',
      inlineTags: [],
      tags: [
        {
          delimiter: '*',
          description: 'A description',
          descriptionLines: [
            {
              delimiter: '',
              description: '',
              postDelimiter: '',
              initial: '',
              type: 'JsdocDescriptionLine'
            },
            {
              delimiter: '*',
              description: 'A description',
              postDelimiter: ' ',
              initial: ' ',
              type: 'JsdocDescriptionLine'
            }
          ],
          inlineTags: [],
          name: 'Some',
          parsedType: null,
          postDelimiter: ' ',
          postName: ' ',
          postTag: '',
          postType: '',
          tag: 'param',
          type: 'JsdocTag',
          rawType: '',
          initial: ' ',
          typeLines: []
        }
      ]
    });
    expect(str).to.equal(`/**
 * @param
 * Some A description
 */`);
  });

  it('handles custom stringification rules', () => {
    const str = estreeToString({
      type: 'JsdocTypeObject',
      meta: {
        separator: 'comma'
      },
      elements: [
        {
          type: 'JsdocTypeObjectField',
          optional: false,
          readonly: false,
          meta: {
            quote: undefined
          },
          key: {
            type: 'JsdocTypeComputedProperty',
            value: {
              type: 'Program',
              start: 0,
              end: 18,
              body: [
                {
                  type: 'ExpressionStatement',
                  start: 0,
                  end: 18,
                  expression: {
                    type: 'MemberExpression',
                    start: 0,
                    end: 18,
                    object: {
                      type: 'Identifier',
                      // @ts-expect-error Ok
                      start: 0,
                      end: 6,
                      name: 'Symbol'
                    },
                    property: {
                      type: 'Identifier',
                      // @ts-expect-error Ok
                      start: 7,
                      end: 18,
                      name: 'hasInstance'
                    },
                    computed: false
                  }
                }
              ],
              sourceType: 'script'
            }
          },
          right: {
            type: 'JsdocTypeName',
            value: 'string'
          }
        }
      ]
    }, {
      jtppStringificationRules: generate
    });

    expect(str).to.equal('{{[Symbol.hasInstance]: string}}');
  });
});

describe('estreeToString with a multiline type and no name', function () {
  it('keeps the space before the description', function () {
    const value = `*
 * @returns {Array<
 *   string
 * >} desc
 `;
    const ast = commentParserToESTree(
      parseComment({value}, ''), 'typescript'
    );
    expect(ast.tags[0].postType).to.equal(' ');
    expect(estreeToString(ast)).to.equal(`/**
 * @returns {Array<string>} desc
 */`);
    expect(estreeToString(ast, {preferRawType: true})).to.equal(`/*${value}*/`);
  });
});
