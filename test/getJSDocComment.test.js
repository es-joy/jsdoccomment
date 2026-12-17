import {RuleTester, SourceCode} from 'eslint';
import {traverse} from 'estraverse';
import typescriptEslintParser from 'typescript-eslint';
import TSVisitorKeys from '@typescript-eslint/visitor-keys';
import {getJSDocComment} from '../src/index.js';

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.ClassDeclaration}
 *   TSClassDeclaration
 */

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.FunctionDeclaration}
 *   TSFunctionDeclaration
 */

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.Program}
 *   TSProgram
 */

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.ExportNamedDeclaration}
 *   TSExportNamedDeclaration
 */

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.TSModuleDeclaration}
 *   TSModuleDeclaration
 */

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.TSModuleBlock}
 *   TSModuleBlock
 */

/**
 * @typedef {import('@typescript-eslint/types').TSESTree.StaticBlock}
 *   TSStaticBlock
 */

/**
 * @typedef {(
 *   code: string,
 *   options: Record<string, boolean|Record<string, boolean>>
 * ) => {
 *   ast: import('eslint').AST.Program
 * }} ParseTypeScriptForESLint
 */
const parseTypeScriptForESLint = /** @type {ParseTypeScriptForESLint} */ (
  typescriptEslintParser.parser.parseForESLint
);

/**
 * @param {string} code
 * @param {boolean} [jsx]
 * @returns {import('eslint').AST.Program}
 */
function parseTypeScriptAddingParents (code, jsx = false) {
  const {ast} = parseTypeScriptForESLint(code, {
    tokens: true,
    comment: true,
    loc: true,
    range: true,
    ecmaFeatures: {jsx}
  });

  const program = /** @type {import('eslint').AST.Program} */ (
    ast
  );

  traverse(program, {
    enter (node, parent) {
      if (!node || !parent) {
        return;
      }

      /** @type {import('estree').Node & {parent: import('estree').Node}} */ (
        node
      ).parent = parent;
    },
    keys: /** @type {Record<string, string[]>} */ (
      TSVisitorKeys.visitorKeys
    )
  });
  return program;
}

/**
 * @param {string} code
 * @param {boolean} [jsx]
 * @returns {{
 *   ast: import('eslint').AST.Program,
 *   sourceCode: import('eslint').SourceCode
 * }}
 */
function getTypeScriptSourceCode (code, jsx = false) {
  const ast = parseTypeScriptAddingParents(code, jsx);
  return {
    ast,
    sourceCode: new SourceCode(code, ast)
  };
}

const overloadSettings = {
  maxLines: 1,
  minLines: 0
};

/**
 * @param {import('eslint').AST.Program} program
 * @param {string} type
 * @returns {import('eslint').Rule.Node}
 */
const findFirstNode = (program, type) => {
  /** @type {import('estree').Node|undefined} */
  let found;
  traverse(program, {
    enter (node) {
      if (!found && node.type === type) {
        found = node;
      }
    },
    keys: /** @type {Record<string, string[]>} */ (
      TSVisitorKeys.visitorKeys
    )
  });
  return /** @type {import('eslint').Rule.Node} */ (found);
};

/**
 * @param {import('eslint').Rule.RuleContext} ctxt
 */
const getSettings = (ctxt) => {
  const jsdocSettings = /** @type {{maxLines: number, minLines: number}} */ (
    ctxt.settings.jsdoc
  );
  return {
    maxLines: Number(jsdocSettings?.maxLines ?? 1),
    minLines: Number(jsdocSettings?.minLines ?? 0)
  };
};

/** @type {import('eslint').Rule.RuleModule} */
const rule = {
  create (ctxt) {
    const {sourceCode} = ctxt;
    const settings = getSettings(ctxt);
    if (!settings) {
      return {};
    }

    return {
      ArrowFunctionExpression (node) {
        const comment = getJSDocComment(sourceCode, node, settings);
        if (comment !== null) {
          return;
        }
        ctxt.report({
          messageId: 'missingJsDoc',
          node
        });
      },
      Property (node) {
        const comment = getJSDocComment(sourceCode, node, settings);
        if (comment !== null) {
          return;
        }
        ctxt.report({
          messageId: 'missingJsDoc',
          node
        });
      },
      ObjectExpression (node) {
        const comment = getJSDocComment(sourceCode, node, settings);
        if (comment !== null) {
          return;
        }
        ctxt.report({
          messageId: 'missingJsDoc',
          node
        });
      }
    };
  },
  meta: {
    messages: {
      missingJsDoc: 'Missing JSDoc comment.'
    },
    type: 'layout'
  }
};

const ruleTester = new RuleTester();

describe('`getJSDocComment` overload comments', function () {
  it(
    'handles ExportNamedDeclaration with VariableDeclaration ' +
    'for getCurrentOverloadName',
    function () {
      const code = 'export const value = 1;';
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const declaration =
        /** @type {import('../src/jsdoccomment.js').ESLintOrTSNode} */ (
          ast.body[0]
        );
      const comment = getJSDocComment(
        sourceCode,
        declaration,
        overloadSettings,
        {checkOverloads: true}
      );
      expect(comment).to.equal(null);
    }
  );

  it('gets the comment of the first of thousands of overloads', function () {
    const count = 5000;
    const code = '/** Overload docs */\n' +
      'export function f (a: string): void;\n'.repeat(count) +
      'export function f (a: unknown) {}';
    const {ast, sourceCode} = getTypeScriptSourceCode(code);
    const implementation =
      /** @type {import('estree').ExportNamedDeclaration} */ (
        ast.body[count]
      ).declaration;

    const comment = getJSDocComment(
      sourceCode,
      /** @type {import('eslint').Rule.Node} */ (
        /** @type {unknown} */ (implementation)
      ),
      overloadSettings,
      {checkOverloads: true}
    );
    expect(comment?.value).to.equal('* Overload docs ');
  });

  it('gets an export default overload comment from a previous overload',
    function () {
      const code = '/** Default overload docs */\n' +
        'export default function f (a: string): void;\n' +
        'export default function f (a: number): void;\n' +
        'export default function f (a: unknown) {}';
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const implementation =
        /** @type {import('estree').ExportDefaultDeclaration} */ (
          ast.body[2]
        ).declaration;

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (
          /** @type {unknown} */ (implementation)
        ),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Default overload docs');
    });

  it('gets an anonymous export default overload comment',
    function () {
      const code = '/** Anonymous overload docs */\n' +
        'export default function (a: string): void;\n' +
        'export default function (a: number): void;\n' +
        'export default function (a: unknown) {}';
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const implementation =
        /** @type {import('estree').ExportDefaultDeclaration} */ (
          ast.body[2]
        ).declaration;

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (
          /** @type {unknown} */ (implementation)
        ),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Anonymous overload docs');
    });

  it('gets a class method overload comment from a previous overload',
    function () {
      const code = `
        class Example {
          /** Class overload docs */
          value(input: string): string;
          value(input: number): number;
          value(input: string | number): string | number {
            return input;
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const implementation =
        /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[2];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (implementation),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Class overload docs');
    });

  it('gets the overload comment of a method named by a string', function () {
    const code = `
      class Example {
        /** String overload docs */
        'value-of'(input: string): string;
        'value-of'(input: number): number;
        'value-of'(input: string | number): string | number {
          return input;
        }
      }
    `;
    const {ast, sourceCode} =
      getTypeScriptSourceCode(code);
    const implementation =
      /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[2];

    const comment = getJSDocComment(
      sourceCode,
      /** @type {import('eslint').Rule.Node} */ (implementation),
      overloadSettings,
      {checkOverloads: true}
    );

    expect(comment?.value).to.contain('String overload docs');
  });

  it('gets an abstract method overload comment from a previous overload',
    function () {
      const code = `
        abstract class Example {
          /** Abstract overload docs */
          abstract value(input: string): string;
          abstract value(input: number): number;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const overload =
        /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (overload),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Abstract overload docs');
    });

  it('does not use a previous class method comment for a different name',
    function () {
      const code = `
        class Example {
          /** Other method docs */
          value(input: string): string;
          other(input: number): number;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const method =
        /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (method),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('does not use a previous class method implementation comment',
    function () {
      const code = `
        class Example {
          /** Implementation docs */
          value() {
            return 1;
          }
          value() {
            return 2;
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const method =
        /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (method),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('does not use the comment of a container for functions within it',
    function () {
      for (const [code, type] of [
        [
          '/** A button. */\n' +
            `const B = styled.button\`color: \${(p) => p.c};\`;`,
          'ArrowFunctionExpression'
        ],
        [
          '/** The handlers. */\nconst handlers = [(x) => x];',
          'ArrowFunctionExpression'
        ],
        [
          '/** The module. */\ndeclare module "m" {\n' +
            '  export function f(a: string): string;\n}',
          'TSDeclareFunction'
        ],
        [
          '/** The class. */\nclass A {\n  accessor f = (a: string) => a;\n}',
          'ArrowFunctionExpression'
        ],
        [
          '/** The class. */\nabstract class A {\n' +
            '  abstract m(a: string): string;\n}',
          'TSEmptyBodyFunctionExpression'
        ]
      ]) {
        const {ast, sourceCode} = getTypeScriptSourceCode(code);

        expect(getJSDocComment(
          sourceCode, findFirstNode(ast, type), overloadSettings
        ), code).to.equal(null);
      }
    });

  it('does not use the comment of JSX for the functions within it',
    function () {
      for (const code of [
        '/** A list. */\nconst list = <List render={(a) => a} />;',
        '/** A modal. */\nconst modal = <Modal>{(close) => close}</Modal>;',
        'class A {\n  /** The header. */\n' +
          '  el = <Foo onClick={(e) => e} />;\n}'
      ]) {
        const {ast, sourceCode} = getTypeScriptSourceCode(code, true);

        expect(getJSDocComment(
          sourceCode,
          findFirstNode(ast, 'ArrowFunctionExpression'),
          overloadSettings
        ), code).to.equal(null);
      }
    });

  it('gets the comment of a function in JSX', function () {
    const code = 'const list = <List\n' +
      '  render={/** Renders. */ (a) => a}\n/>;';
    const {ast, sourceCode} = getTypeScriptSourceCode(code, true);

    expect(getJSDocComment(
      sourceCode,
      findFirstNode(ast, 'ArrowFunctionExpression'),
      overloadSettings
    )?.value).to.contain('Renders.');
  });

  it('gets the comment before a JSX attribute for its function',
    function () {
      const code = 'const el = <Button\n' +
        '  /** Handles the click. */\n' +
        '  onClick={(e) => e}\n/>;';
      const {ast, sourceCode} = getTypeScriptSourceCode(code, true);

      expect(getJSDocComment(
        sourceCode,
        findFirstNode(ast, 'ArrowFunctionExpression'),
        overloadSettings
      )?.value).to.contain('Handles the click.');
    });

  it('measures the distance of a comment from the `(` of an IIFE',
    function () {
      for (const [code, expected] of /** @type {[string, string|null][]} */ ([
        ['/** Header */\n\n(function () {})();', null],
        ['/** Doc */\n(function () {})();', 'Doc'],
        ['/** Doc */\n// note\n(function () {})();', 'Doc']
      ])) {
        const {ast, sourceCode} = getTypeScriptSourceCode(code);
        const comment = getJSDocComment(
          sourceCode,
          findFirstNode(ast, 'FunctionExpression'),
          overloadSettings
        );
        if (expected === null) {
          expect(comment, code).to.equal(null);
        } else {
          expect(comment?.value, code).to.contain(expected);
        }
      }
    });

  it('gets the comment of an abstract method', function () {
    const code = 'abstract class A {\n  /** The method. */\n' +
      '  abstract m(a: string): string;\n}';
    const {ast, sourceCode} = getTypeScriptSourceCode(code);

    expect(getJSDocComment(
      sourceCode,
      findFirstNode(ast, 'TSEmptyBodyFunctionExpression'),
      overloadSettings
    )?.value).to.contain('The method.');
  });

  it('does not use getter comments for setter pairs',
    function () {
      const code = `
        class Example {
          /** Getter docs */
          get value() {
            return 1;
          }
          set value(input: number) {
            this.internalValue = input;
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const setter =
        /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (setter),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('still gets a function overload comment from a previous declaration',
    function () {
      const code = `
        /** Function overload docs */
        function value(input: string): string;
        function value(input: number): number;
        function value(input: string | number): string | number {
          return input;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (ast.body[2]),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Function overload docs');
    });

  it('gets a comment before other block comments', function () {
    for (const hint of [
      '/* istanbul ignore next */', '/*! #__NO_SIDE_EFFECTS__ */'
    ]) {
      const code = `
        /** Function docs */
        ${hint}
        export function value () {}
      `;
      const {ast, sourceCode} = getTypeScriptSourceCode(code);

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (ast.body[0]),
        {maxLines: 1, minLines: 0}
      );

      expect(comment?.value).to.contain('Function docs');
    }
  });

  it('does not get a comment above another comment and a blank line',
    function () {
      for (const directive of ['/* global jQuery */', '// Helpers']) {
        const code = `
          /** @file Page setup helpers. */
          ${directive}

          export function init () {}
        `;
        const {ast, sourceCode} = getTypeScriptSourceCode(code);

        const comment = getJSDocComment(
          sourceCode,
          /** @type {import('eslint').Rule.Node} */ (ast.body[0]),
          {maxLines: 1, minLines: 0}
        );

        expect(comment).to.equal(null);
      }
    });

  it('gets a nested function overload comment from a previous overload',
    function () {
      const code = `
        function outer() {
          /** Nested function overload docs */
          function value(input: string): string;
          function value(input: number): number;
          function value(input: string | number): string | number {
            return input;
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const outer = /** @type {TSFunctionDeclaration} */ (ast.body[0]);
      const implementation = outer.body.body[2];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (implementation),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Nested function overload docs');
    });

  it('does not check overload siblings without a statement-list parent',
    function () {
      const code = `
        function value(input: string): string {
          return input;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const declaration = /** @type {TSFunctionDeclaration} */ (ast.body[0]);
      const {parent} = declaration;
      declaration.parent =
        /** @type {TSFunctionDeclaration['parent']} */ (
          /** @type {unknown} */ (declaration.id)
        );

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (declaration),
        overloadSettings,
        {checkOverloads: true}
      );

      declaration.parent = parent;
      expect(comment).to.equal(null);
    });

  it('gets a static block function overload comment from a previous overload',
    function () {
      const code = `
        class Example {
          static {
            /** Static block overload docs */
            function value(input: string): string;
            function value(input: number): number;
            function value(input: string | number): string | number {
              return input;
            }
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const block =
        /** @type {TSStaticBlock} */ (
          /** @type {TSClassDeclaration} */ (ast.body[0]).body.body[0]
        );
      const implementation = block.body[2];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (implementation),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Static block overload docs');
    });

  it('gets a namespace export overload comment from a previous overload',
    function () {
      const code = `
        namespace Example {
          /** Namespace overload docs */
          export function value(input: string): string;
          export function value(input: number): number;
          export function value(input: string | number): string | number {
            return input;
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const namespaceAst = /** @type {TSProgram} */ (ast);
      const namespace = /** @type {TSModuleDeclaration} */ (
        namespaceAst.body[0]
      );
      const namespaceBody =
        /** @type {TSModuleBlock} */ (namespace.body);
      const implementation =
        /** @type {TSFunctionDeclaration} */ (
          /** @type {TSExportNamedDeclaration} */ (
            namespaceBody.body[2]
          ).declaration
        );

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (implementation),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Namespace overload docs');
    });

  it('gets a nested class method overload comment from a previous overload',
    function () {
      const code = `
        function outer() {
          class Example {
            /** Nested class overload docs */
            value(input: string): string;
            value(input: number): number;
            value(input: string | number): string | number {
              return input;
            }
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const outer = /** @type {TSFunctionDeclaration} */ (ast.body[0]);
      const classDeclaration =
        /** @type {TSClassDeclaration} */ (outer.body.body[0]);
      const implementation = classDeclaration.body.body[2];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (implementation),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment?.value).to.contain('Nested class overload docs');
    });

  it('does not use a nested function overload comment for a different name',
    function () {
      const code = `
        function outer() {
          /** Nested function overload docs */
          function value(input: string): string;
          function other(input: number): number;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const outer = /** @type {TSFunctionDeclaration} */ (ast.body[0]);
      const overload = outer.body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (overload),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('does not use a previous function implementation comment',
    function () {
      const code = `
        function outer() {
          /** Implementation docs */
          function value(input: string): string {
            return input;
          }
          function value(input: number): number;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const outer = /** @type {TSFunctionDeclaration} */ (ast.body[0]);
      const overload = outer.body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (overload),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('does not use computed method overload comments',
    function () {
      const code = `
        const key = 'value';
        class Example {
          /** Computed overload docs */
          [key](input: string): string;
          [key](input: number): number;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const method =
        /** @type {TSClassDeclaration} */ (ast.body[1]).body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (method),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('does not use a previous computed method for a normal method',
    function () {
      const code = `
        const key = 'value';
        class Example {
          /** Computed overload docs */
          [key](input: string): string;
          value(input: number): number;
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const method =
        /** @type {TSClassDeclaration} */ (ast.body[1]).body.body[1];

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (method),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });

  it('does not use a previous export variable comment',
    function () {
      const code = `
        namespace Example {
          /** Namespace overload docs */
          export const value = 1;
          export function value(input: string | number): string | number {
            return input;
          }
        }
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const namespaceAst = /** @type {TSProgram} */ (ast);
      const namespace = /** @type {TSModuleDeclaration} */ (
        namespaceAst.body[0]
      );
      const namespaceBody =
        /** @type {TSModuleBlock} */ (namespace.body);
      const implementation =
        /** @type {TSFunctionDeclaration} */ (
          /** @type {TSExportNamedDeclaration} */ (
            namespaceBody.body[1]
          ).declaration
        );

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (implementation),
        overloadSettings,
        {checkOverloads: true}
      );

      expect(comment).to.equal(null);
    });
});

describe('`getJSDocComment` exported variable declarations', function () {
  it('gets the comment before `export` of an exported variable',
    function () {
      const code = `
        /** Value docs */
        export const value = 1;
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const program = /** @type {TSProgram} */ (ast);
      const {declaration} = /** @type {TSExportNamedDeclaration} */ (
        program.body[0]
      );

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (declaration),
        overloadSettings
      );

      expect(comment?.value).to.equal('* Value docs ');
    });

  it('gets the comment before `export` of an exported declared variable',
    function () {
      const code = `
        /** Value docs */
        export declare const value: number;
      `;
      const {ast, sourceCode} =
        getTypeScriptSourceCode(code);
      const program = /** @type {TSProgram} */ (ast);
      const {declaration} = /** @type {TSExportNamedDeclaration} */ (
        program.body[0]
      );

      const comment = getJSDocComment(
        sourceCode,
        /** @type {import('eslint').Rule.Node} */ (declaration),
        overloadSettings
      );

      expect(comment?.value).to.equal('* Value docs ');
    });
});

ruleTester.run('getJSDocComment', rule, {
  invalid: [{
    code: 'var a = {};',
    errors: [{messageId: 'missingJsDoc'}]
  }, {
    code: 'var x = (a => a, b => b);',
    errors: [{messageId: 'missingJsDoc'}, {messageId: 'missingJsDoc'}]
  }, {
    code: `
      var comment = /** @type {EsprimaComment} */ ({
          value: text
      });
    `,
    errors: [{messageId: 'missingJsDoc'}]
  }],
  valid: [{
    code: `
    /** Doc */
    var a = {};
    `
  }, {
    code: `
    /** Doc */
    var x = (a => a, b => b);
    `
  }, {
    code: `
    /** Doc */
    // eslint-disable-next-line no-var
    var a = {};
    `
  }, {
    code: `
      app.use(
        /** @type {express.ErrorRequestHandler} */
        (
          (err, req, res, next) => {
            // foo
          }
        )
      );
    `
  }, {
    code: `
      app.use(
        (
          /** @param err */
          (err, req, res, next) => {
            // foo
          }
        )
      );
    `
  }]
});

describe('`getJSDocComment` exported declarations', function () {
  /**
   * @param {string} code
   * @returns {ReturnType<typeof getJSDocComment>}
   */
  const getExportedDeclarationComment = (code) => {
    const {ast, sourceCode} = getTypeScriptSourceCode(code);
    const exportDeclaration =
      /** @type {TSExportNamedDeclaration} */ (
        /** @type {TSProgram} */ (ast).body[0]
      );

    return getJSDocComment(
      sourceCode,
      /** @type {import('eslint').Rule.Node} */ (
        /** @type {unknown} */ (exportDeclaration.declaration)
      ),
      overloadSettings
    );
  };

  it('gets the comment of an exported namespace', function () {
    const comment = getExportedDeclarationComment(`
      /** Namespace docs */
      export namespace Example {}
    `);

    expect(comment?.value).to.contain('Namespace docs');
  });

  it('gets the comment of an exported declared namespace', function () {
    const comment = getExportedDeclarationComment(`
      /** Declared namespace docs */
      export declare namespace Example {}
    `);

    expect(comment?.value).to.contain('Declared namespace docs');
  });

  it('gets the comment of a class decorated after `export`', function () {
    const comment = getExportedDeclarationComment(`
      /** Class docs */
      export @Entity('users') class User {}
    `);

    expect(comment?.value).to.contain('Class docs');
  });

  it('gets the comment of a class decorated after `export default`',
    function () {
      const comment = getExportedDeclarationComment(`
        /** Default class docs */
        export default @Entity('users') class User {}
      `);

      expect(comment?.value).to.contain('Default class docs');
    });
});
