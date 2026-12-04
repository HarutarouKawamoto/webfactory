// Local ESLint rules for the extra tests in sites/*/tests (factory-owned, wired in eslint.config.js).
// They catch locators that are structurally broken — a test no correct site can pass — before the
// spec PR reaches a human, instead of after every repair round of the implementation stage.

/** Walk a call chain (`page.locator('dt').first()`) down to the call made on `page`, if any. */
function rootPageCall(node) {
  let cur = node;
  while (cur) {
    if (cur.type === 'CallExpression') {
      const callee = cur.callee;
      if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier' && callee.object.name === 'page')
        return cur;
      cur = callee.type === 'MemberExpression' ? callee.object : null;
    } else if (cur.type === 'MemberExpression') {
      cur = cur.object;
    } else {
      return null;
    }
  }
  return null;
}

const calleeName = (call) =>
  call.callee.type === 'MemberExpression' && call.callee.property.type === 'Identifier'
    ? call.callee.property.name
    : null;

/** The leading text of a string argument (plain or template literal), or null. */
function leadingText(arg) {
  if (!arg) return null;
  if (arg.type === 'Literal' && typeof arg.value === 'string') return arg.value;
  if (arg.type === 'TemplateLiteral') return arg.quasis[0]?.value.cooked ?? null;
  return null;
}

const noCssInnerLocator = {
  meta: {
    type: 'problem',
    docs: { description: 'has/hasNot must not take a raw CSS locator built from page' },
    schema: [],
    messages: {
      inner:
        '`{{key}}: page.locator(…)` is searched INSIDE each outer match, so a structural selector here ' +
        "(e.g. locator('dt', { has: page.locator('dt') }) — a dt inside a dt) silently matches nothing. " +
        'Use a role/text locator the spec defines (page.getByRole / page.getByText), or chain from the outer locator.',
    },
  },
  create(context) {
    return {
      Property(node) {
        const key = node.key.type === 'Identifier' ? node.key.name : node.key.value;
        if (key !== 'has' && key !== 'hasNot') return;
        // Only options objects passed to locator(...) / filter(...).
        const call = node.parent?.parent;
        if (call?.type !== 'CallExpression' || !['locator', 'filter'].includes(calleeName(call))) return;
        const root = rootPageCall(node.value);
        if (root && calleeName(root) === 'locator')
          context.report({ node: node.value, messageId: 'inner', data: { key } });
      },
    };
  },
};

const noXpathLocator = {
  meta: {
    type: 'problem',
    docs: { description: 'no XPath locators in tests' },
    schema: [],
    messages: {
      xpath:
        'XPath ties the test to DOM structure the spec never defined. Reach the element by the role and ' +
        "name the spec gives it (getByRole('definition', …), a named region, getByText) instead.",
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (calleeName(node) !== 'locator') return;
        const text = leadingText(node.arguments[0])?.trimStart();
        // Playwright treats `xpath=…`, `//…` and `..` as XPath.
        if (text && /^(xpath=|\/\/|\.\.)/.test(text)) context.report({ node: node.arguments[0], messageId: 'xpath' });
      },
    };
  },
};

export default {
  meta: { name: 'webfactory-tests' },
  rules: { 'no-css-inner-locator': noCssInnerLocator, 'no-xpath-locator': noXpathLocator },
};
