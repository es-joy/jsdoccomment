import {parse as espree} from 'espree';
import {
  commentParserToESTree,
  parseComment,
  parse,
  traverse,
  tryParse
} from '../src/index.js';

describe('parse and tryParse', function () {
  it('Parse a type nested within the depth limit', function () {
    const type = 'a' + '[]'.repeat(400);
    let count = 0;
    traverse(parse(type, 'typescript'), () => {
      count++;
    });
    // Each `[]` is a generic `Array` node holding the element
    expect(count).to.equal(801);
    expect(tryParse(type).type).to.equal('JsdocTypeGeneric');
  });

  it('Parse a type with a computed property key', function () {
    // The plugin passes espree, so the key is an ESTree node, which is not a
    //   type node
    const result = parse('{[Symbol.dispose](): void}', 'typescript', {
      computedPropertyParser: espree
    });
    expect(result.type).to.equal('JsdocTypeObject');
  });

  it('Reject a type nested too deeply to walk', function () {
    for (const type of [
      'a' + '?'.repeat(3000),
      'a' + '[]'.repeat(3000),
      'a' + '.a'.repeat(3000),
      'a' + '!'.repeat(3000)
    ]) {
      expect(() => {
        parse(type, 'typescript');
      }).to.throw('The type is nested more than 500 levels deep');
      expect(() => {
        tryParse(type);
      }).to.throw('The type is nested more than 500 levels deep');
    }
  });

  it('Leave a too deeply nested tag type unparsed', function () {
    const parsed = commentParserToESTree(parseComment({
      value: `* @type {a${'?'.repeat(3000)}}`
    }, ''), 'typescript');
    expect(parsed.tags[0].parsedType).to.equal(null);
  });
});
