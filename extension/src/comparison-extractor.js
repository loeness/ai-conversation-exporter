(function attachGptExporterComparisonExtractor(root) {
  'use strict';

  const api = root.GptExporter || (root.GptExporter = {});
  const MAX_SOURCE_BYTES = 256 * 1024;
  const MAX_AST_NODES = 45000;
  const MAX_AST_DEPTH = 128;
  const MAX_EVAL_DEPTH = 64;
  const MAX_EVAL_STEPS = 15000;
  const MAX_TOTAL_EVAL_STEPS = 90000;
  const MAX_CARDS = 12;
  const MAX_LIST_LENGTH = 128;
  const MAX_DATA_ENTRIES = 18000;
  const MAX_TEXT_LENGTH = 8000;
  const MAX_OUTPUT_TEXT = 24000;
  const MAX_OUTPUT_NODES = 1600;
  const MAX_STATIC_OUTPUT_TEXT = 160000;
  const MAX_STATIC_OUTPUT_NODES = 10000;
  const RESERVED = new Set(['DIL', '__dil', '__dilSafe', 'Math', 'Array', 'Number']);
  const JSX_TYPES = new Set([
    'card', 'box', 'row', 'column', 'text', 'title', 'caption', 'divider', 'table',
    'table-row', 'table-cell', 'strong', 'em', 'bold', 'italic', 'code',
    'list', 'list-item', 'badge', 'heading', 'label'
  ]);
  const JSX_PROPS = new Set(['header', 'color', 'align', 'size', 'weight', 'variant']);
  const LAYOUT_TYPES = ['box', 'row', 'col', 'column', 'grid', 'grid-item', 'card', 'stack', 'div', 'section'];
  const STATIC_TYPES = new Set([
    ...JSX_TYPES, 'fragment', 'grid', 'grid-item', 'col', 'slider', 'spacer', 'icon',
    'blockquote', 'math', 'svg', 'g', 'path', 'rect', 'ellipse', 'circle', 'line',
    'polyline', 'polygon', 'defs', 'marker', 'tspan', 'desc', ...LAYOUT_TYPES,
    'span', 'p', 'progress', 'progress-bar'
  ]);
  const STATIC_PROPS = new Set([
    ...JSX_PROPS, 'background', 'border', 'radius', 'padding', 'gap', 'flex', 'wrap',
    'height', 'minHeight', 'width', 'columns', 'marker', 'lineThrough', 'name', 'block',
    'value', 'min', 'max', 'step', 'viewBox', 'x', 'y', 'x1', 'x2', 'y1', 'y2',
    'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fillOpacity', 'stroke',
    'strokeWidth', 'strokeDasharray', 'strokeOpacity', 'opacity', 'fontSize', 'fontWeight',
    'textAnchor', 'transform', 'id', 'refX', 'refY', 'markerWidth', 'markerHeight',
    'markerUnits', 'orient', 'markerStart', 'markerMid', 'markerEnd', 'style',
    'backgroundColor', 'minWidth', 'maxWidth', 'justify', 'hidden', 'selected', 'defaultValue'
  ]);
  const STYLE_PROPS = [
    'display', 'flexDirection', 'flexWrap', 'flex', 'flexGrow', 'flexShrink', 'flexBasis',
    'gridTemplateColumns', 'gap', 'padding', 'width', 'minWidth', 'maxWidth', 'height',
    'minHeight', 'maxHeight', 'alignItems', 'justifyContent', 'background', 'backgroundColor',
    'color', 'border', 'borderWidth', 'borderColor', 'borderRadius', 'fontSize', 'fontWeight',
    'lineHeight', 'textAlign', 'textDecoration'
  ];
  const OMITTED_TYPES = new Set([
    'button', 'pressable', 'segmented-control', 'tooltip', '__chatgptClientDefinedWidget'
  ]);
  const UNSUPPORTED = Symbol('unsupported');
  const MISSING = Symbol('missing');

  function check(condition) {
    if (!condition) throw UNSUPPORTED;
  }

  function isScalar(value) {
    return value === null || typeof value === 'boolean'
      || (typeof value === 'string' && value.length <= MAX_TEXT_LENGTH)
      || (typeof value === 'number' && Number.isFinite(value));
  }

  function checkedScalar(value) {
    check(isScalar(value));
    return value;
  }

  function isSafeKey(key) {
    return (typeof key === 'string' || (typeof key === 'number' && Number.isFinite(key)))
      && key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
  }

  function dataProperty(object, key) {
    check(object && typeof object === 'object' && isSafeKey(key));
    const descriptor = Object.getOwnPropertyDescriptor(object, key);
    if (!descriptor) return MISSING;
    check(Object.hasOwn(descriptor, 'value'));
    return descriptor.value;
  }

  function cloneJson(value, budget, depth = 0) {
    check(depth <= MAX_EVAL_DEPTH && --budget.remaining >= 0);
    if (isScalar(value)) return value;
    check(value && typeof value === 'object');
    if (Array.isArray(value)) {
      check(value.length <= MAX_LIST_LENGTH && value.length <= budget.remaining);
      const items = [];
      for (let index = 0; index < value.length; index += 1) {
        items.push(cloneJson(dataProperty(value, index), budget, depth + 1));
      }
      return items;
    }
    const record = Object.create(null);
    for (const key of Object.keys(value)) {
      // Prototype-related property names have no representation in interpreter data.
      if (isSafeKey(key)) record[key] = cloneJson(dataProperty(value, key), budget, depth + 1);
    }
    return record;
  }

  function identifier(node, name) {
    return node?.type === 'Identifier' && node.name === name;
  }

  function directCall(node, name) {
    return node?.type === 'CallExpression' && !node.optional && identifier(node.callee, name);
  }

  function methodCall(node, receiver, method) {
    const callee = node?.callee;
    return node?.type === 'CallExpression' && !node.optional
      && callee?.type === 'MemberExpression' && !callee.optional && !callee.computed
      && identifier(callee.object, receiver) && identifier(callee.property, method);
  }

  function jsxType(node) {
    if (methodCall(node, '__dil', 'jsx') && node.arguments[0]?.type === 'Literal') {
      return node.arguments[0].value;
    }
    return null;
  }

  function isFragment(node) {
    const component = node?.arguments?.[0];
    return methodCall(node, '__dil', 'jsx') && component?.type === 'MemberExpression'
      && !component.optional && !component.computed
      && identifier(component.object, '__dil') && identifier(component.property, 'Fragment');
  }

  function objectProperties(node) {
    check(node?.type === 'ObjectExpression' && node.properties.length <= MAX_LIST_LENGTH);
    return node.properties.map(property => {
      check(property.type === 'Property' && property.kind === 'init' && !property.method && !property.computed);
      const key = property.key.type === 'Identifier' ? property.key.name : property.key.value;
      check(isSafeKey(key));
      return [String(key), property.value];
    });
  }

  function literalState(node, budget, depth = 0) {
    check(node && depth <= MAX_EVAL_DEPTH && --budget.remaining >= 0);
    if (node.type === 'Literal') return checkedScalar(node.value);
    if (node.type === 'UnaryExpression' && node.operator === '-'
      && node.argument.type === 'Literal' && typeof node.argument.value === 'number') {
      return checkedScalar(-node.argument.value);
    }
    if (node.type === 'ArrayExpression') {
      check(node.elements.length <= MAX_LIST_LENGTH);
      return node.elements.map(item => literalState(item, budget, depth + 1));
    }
    const value = Object.create(null);
    for (const [key, entry] of objectProperties(node)) {
      value[key] = literalState(entry, budget, depth + 1);
    }
    return value;
  }

  function arrow(node) {
    check(node?.type === 'ArrowFunctionExpression' && !node.async && node.params.length <= 3);
    const names = node.params.map(param => {
      check(param.type === 'Identifier' && !RESERVED.has(param.name));
      return param.name;
    });
    check(new Set(names).size === names.length);
    return names;
  }

  function renderRoots(program) {
    return program.body.flatMap(statement => {
      const render = statement.expression;
      const jsx = render?.arguments?.[0];
      const component = jsx?.arguments?.[0];
      if (statement.type === 'ExpressionStatement' && methodCall(render, 'DIL', 'render')
        && methodCall(jsx, '__dil', 'jsx') && component?.type === 'ArrowFunctionExpression'
        && !component.async && component.params.length === 0 && component.body.type === 'BlockStatement') {
        return [component.body.body];
      }
      return [];
    });
  }

  function rootBindings(statements, dil, staticBudget) {
    const bindings = new Map();
    const states = new Map();
    const declarations = new Set();
    const jsonRoots = new WeakMap();
    const constants = dataProperty(dil, 'constants');
    const rawView = dataProperty(dil, 'viewState');
    const view = rawView && typeof rawView === 'object' ? dataProperty(rawView, 'root') : MISSING;
    const interpreter = staticBudget && createInterpreter(null, staticBudget, jsonRoots, true);
    const stateBudget = { remaining: MAX_DATA_ENTRIES };

    function declare(identifierNode) {
      check(identifierNode?.type === 'Identifier');
      const name = identifierNode.name;
      check(!RESERVED.has(name) && !declarations.has(name));
      declarations.add(name);
      if (interpreter) check(declarations.size <= 256);
      return name;
    }

    for (const statement of statements) {
      if (statement.type !== 'VariableDeclaration' || statement.kind !== 'const') continue;
      for (const { id, init } of statement.declarations) {
        if (id.type === 'Identifier') {
          const name = declare(id);
          if (methodCall(init, 'DIL', 'useConstants') && init.arguments.length === 0) {
            const reference = Object.create(null);
            if (constants !== MISSING) jsonRoots.set(reference, constants);
            bindings.set(name, reference);
          } else if (init?.type === 'Literal' && isScalar(init.value)) {
            bindings.set(name, init.value);
          } else if (interpreter && init) {
            try {
              bindings.set(name, interpreter.evaluate(init, bindings));
            } catch {
              // Leave unresolved declarations unavailable to their dependent blocks.
            }
          }
          continue;
        }

        if (id.type !== 'ArrayPattern' || id.elements.length !== 2
          || !id.elements.every(element => element?.type === 'Identifier')
          || !methodCall(init, 'DIL', 'useState')) continue;
        const name = declare(id.elements[0]);
        const setter = declare(id.elements[1]);
        const [initial, settings] = init.arguments;
        if (!interpreter && (initial?.type !== 'Literal' || !isScalar(initial.value))) continue;
        try {
          let value = MISSING;
          if (settings?.type === 'ObjectExpression') {
            const key = new Map(objectProperties(settings)).get('key');
            if (key?.type === 'Literal' && typeof key.value === 'string' && isSafeKey(key.value)
              && view && typeof view === 'object') {
              const current = dataProperty(view, key.value);
              if (interpreter && current !== MISSING) value = cloneJson(current, stateBudget);
              else if (isScalar(current)) value = current;
            }
          }
          if (value === MISSING) value = interpreter ? literalState(initial, stateBudget) : initial.value;
          bindings.set(name, value);
          states.set(name, setter);
        } catch (error) {
          if (!interpreter) throw error;
          // Unresolved state is unavailable to blocks that depend on it.
        }
      }
    }
    check(bindings.size <= 256);
    return { bindings, states, jsonRoots };
  }

  function comparisonCandidates(expression, budget) {
    const candidates = new Map();

    function walk(node, containers, depth) {
      check(depth <= MAX_AST_DEPTH && --budget.remaining >= 0);
      const type = jsxType(node);
      if (type === 'segmented-control' && containers.length) {
        const owner = containers.at(-1);
        const candidate = candidates.get(owner) || { control: node, controlCount: 0 };
        candidate.controlCount += 1;
        candidates.set(owner, candidate);
      }

      const ancestors = type === 'box' || type === 'card' ? [...containers, node] : containers;
      if (methodCall(node, '__dil', 'jsx')) {
        // Follow rendered children only. A card in a callback prop has not rendered.
        for (const child of node.arguments.slice(2)) walk(child, ancestors, depth + 1);
        return;
      }
      if (directCall(node, '__dilSafe')) {
        const callback = node.arguments[0];
        if (callback?.type === 'ArrowFunctionExpression' && !callback.async && !callback.params.length &&
            callback.body.type !== 'BlockStatement') walk(callback.body, ancestors, depth + 1);
        return;
      }
      if (node.type === 'ArrayExpression') {
        for (const child of node.elements) if (child) walk(child, ancestors, depth + 1);
      }
    }

    walk(expression, [], 0);
    return [...candidates].sort(([left], [right]) => left.start - right.start);
  }

  function applyBinary(operator, left, right) {
    checkedScalar(left);
    checkedScalar(right);
    switch (operator) {
      case '+': return checkedScalar(left + right);
      case '-': return checkedScalar(left - right);
      case '*': return checkedScalar(left * right);
      case '/': return checkedScalar(left / right);
      case '%': return checkedScalar(left % right);
      case '<': return left < right;
      case '<=': return left <= right;
      case '>': return left > right;
      case '>=': return left >= right;
      case '===': return left === right;
      case '!==': return left !== right;
      default: throw UNSUPPORTED;
    }
  }

  function createInterpreter(control, totalBudget, jsonRoots, staticMode = false) {
    let steps = MAX_EVAL_STEPS;
    let outputText = MAX_OUTPUT_TEXT;
    let outputNodes = MAX_OUTPUT_NODES;
    const nodes = new WeakMap();
    const dataBudget = { remaining: MAX_DATA_ENTRIES };

    function spendSteps(count) {
      steps -= count;
      totalBudget.remaining -= count;
      check(steps >= 0 && totalBudget.remaining >= 0);
    }

    function appendChild(output, value, size, depth = 0) {
      check(depth <= MAX_EVAL_DEPTH && --outputNodes >= 0);
      if (Array.isArray(value)) {
        for (const item of value) appendChild(output, item, size, depth + 1);
      } else if (typeof value === 'string' || typeof value === 'number') {
        const length = String(value).length;
        outputText -= length;
        size.text += length;
        size.nodes += 1;
        output.push(value);
      } else if (value && nodes.has(value)) {
        const childSize = nodes.get(value);
        outputText -= childSize.text;
        outputNodes -= childSize.nodes - 1;
        size.text += childSize.text;
        size.nodes += childSize.nodes;
        output.push(value);
      } else {
        check(value === null || value === undefined || typeof value === 'boolean');
      }
      check(outputText >= 0 && outputNodes >= 0);
    }

    function evaluate(node, scope, depth = 0) {
      check(node && depth <= MAX_EVAL_DEPTH);
      spendSteps(1);
      const read = child => evaluate(child, scope, depth + 1);

      function invoke(callback, values) {
        const names = arrow(callback);
        const inner = new Map(scope);
        names.forEach((name, index) => inner.set(name, values[index]));
        if (callback.body.type !== 'BlockStatement') return evaluate(callback.body, inner, depth + 1);
        const statements = callback.body.body;
        if (staticMode) {
          for (const statement of statements.slice(0, -1)) {
            check(statement.type === 'VariableDeclaration' && statement.kind === 'const');
            for (const { id, init } of statement.declarations) {
              check(id.type === 'Identifier' && !RESERVED.has(id.name) && init);
              inner.set(id.name, evaluate(init, inner, depth + 1));
            }
          }
          const result = statements.at(-1);
          check(result?.type === 'ReturnStatement');
          return evaluate(result.argument, inner, depth + 1);
        }
        check(statements.length === 1 && statements[0].type === 'ReturnStatement');
        return evaluate(statements[0].argument, inner, depth + 1);
      }

      switch (node.type) {
        case 'Literal':
          return checkedScalar(node.value);
        case 'Identifier':
          check(scope.has(node.name));
          return scope.get(node.name);
        case 'ArrayExpression':
          check(node.elements.length <= MAX_LIST_LENGTH);
          return node.elements.map(read);
        case 'ObjectExpression': {
          const data = Object.create(null);
          for (const [key, value] of objectProperties(node)) data[key] = read(value);
          return data;
        }
        case 'TemplateLiteral': {
          check(staticMode && node.expressions.length <= MAX_LIST_LENGTH);
          let value = node.quasis[0].value.cooked;
          for (let index = 0; index < node.expressions.length; index += 1) {
            value = checkedScalar(value + checkedScalar(read(node.expressions[index]))
              + node.quasis[index + 1].value.cooked);
          }
          return checkedScalar(value);
        }
        case 'MemberExpression': {
          check(!node.optional);
          if (staticMode && !node.computed && identifier(node.object, 'Math')
            && identifier(node.property, 'PI')) return Math.PI;
          const object = read(node.object);
          check(object && !nodes.has(object));
          const key = node.computed ? read(node.property) : node.property.name;
          const fromConstants = jsonRoots.has(object);
          const value = dataProperty(fromConstants ? jsonRoots.get(object) : object, key);
          check(value !== MISSING);
          return fromConstants ? cloneJson(value, dataBudget) : value;
        }
        case 'ConditionalExpression':
          return read(node.test) ? read(node.consequent) : read(node.alternate);
        case 'LogicalExpression': {
          const left = read(node.left);
          if (node.operator === '&&') return left && read(node.right);
          if (node.operator === '||') return left || read(node.right);
          if (node.operator === '??') return left ?? read(node.right);
          throw UNSUPPORTED;
        }
        case 'UnaryExpression': {
          const value = checkedScalar(read(node.argument));
          if (node.operator === '!') return !value;
          if (node.operator === '+') return checkedScalar(+value);
          if (node.operator === '-') return checkedScalar(-value);
          throw UNSUPPORTED;
        }
        case 'BinaryExpression':
          if (staticMode && (node.operator === '==' || node.operator === '!=')
            && (node.left.value === null || node.right.value === null)) {
            const other = read(node.left.value === null ? node.right : node.left);
            const isNullish = other === null || other === undefined;
            return node.operator === '==' ? isNullish : !isNullish;
          }
          return applyBinary(node.operator, read(node.left), read(node.right));
        case 'CallExpression': {
          check(!node.optional);
          const args = node.arguments;
          if (node === control) return null;
          if (directCall(node, '__dilSafe')) {
            check(args.length === 1 || args.length === 2);
            return invoke(args[0], []);
          }
          if (methodCall(node, '__dil', 'jsx')) {
            const type = staticMode && isFragment(node) ? 'fragment' : jsxType(node);
            if (control) check(type !== 'slider' && type !== 'stepper');
            if (staticMode && (OMITTED_TYPES.has(type) || identifier(args[0], 'FileCite'))) return null;
            check((staticMode ? STATIC_TYPES : JSX_TYPES).has(type));
            const props = {};
            if (args[1] && !(args[1].type === 'Literal' && args[1].value === null)) {
              for (const [key, expression] of objectProperties(args[1])) {
                if (!(staticMode ? STATIC_PROPS : JSX_PROPS).has(key)) continue;
                const value = staticMode && key === 'style' && expression.type === 'ObjectExpression'
                  ? Object.assign(Object.create(null), Object.fromEntries(objectProperties(expression)
                    .filter(([field]) => STYLE_PROPS.includes(field)).map(([field, item]) => [field, read(item)])))
                  : read(expression);
                if (staticMode && ['border', 'style'].includes(key) && value && typeof value === 'object') {
                  const fields = {};
                  for (const field of key === 'style' ? STYLE_PROPS : ['size', 'color']) {
                    const item = dataProperty(value, field);
                    if (item !== MISSING) fields[field] = checkedScalar(item);
                  }
                  props[key] = fields;
                } else {
                  props[key] = checkedScalar(value);
                }
              }
            }
            const children = [];
            const size = { nodes: 1, text: 0 };
            if (staticMode) {
              for (const value of Object.values(props)) {
                if (typeof value === 'string') size.text += value.length;
                if (value && typeof value === 'object') {
                  for (const item of Object.values(value)) {
                    if (typeof item === 'string') size.text += item.length;
                  }
                }
              }
              check(size.text <= MAX_OUTPUT_TEXT);
              outputText -= size.text;
              check(outputText >= 0);
            }
            if (!staticMode || (props.hidden !== true && props.style?.display !== 'none')) {
              for (const child of args.slice(2)) appendChild(children, read(child), size);
            }
            const component = { type, props, children };
            nodes.set(component, size);
            return component;
          }
          if (directCall(node, 'Number')) {
            check(args.length === 1);
            return checkedScalar(Number(checkedScalar(read(args[0]))));
          }
          if (methodCall(node, 'Math', 'min') || methodCall(node, 'Math', 'max')) {
            check(args.length > 0 && args.length <= MAX_LIST_LENGTH);
            const values = args.map(arg => Number(checkedScalar(read(arg))));
            return checkedScalar(methodCall(node, 'Math', 'min') ? Math.min(...values) : Math.max(...values));
          }
          if (staticMode && (methodCall(node, 'Math', 'floor') || methodCall(node, 'Math', 'sin')
            || methodCall(node, 'Math', 'cos'))) {
            check(args.length === 1);
            const value = read(args[0]);
            check(typeof value === 'number' && Number.isFinite(value));
            if (identifier(node.callee.property, 'floor')) return Math.floor(value);
            if (identifier(node.callee.property, 'sin')) return Math.sin(value);
            return Math.cos(value);
          }
          if (methodCall(node, 'Array', 'from')) {
            check(args.length === 2);
            const properties = objectProperties(args[0]);
            check(properties.length === 1 && properties[0][0] === 'length');
            const length = read(properties[0][1]);
            check(Number.isInteger(length) && length >= 0 && length <= MAX_LIST_LENGTH);
            arrow(args[1]);
            return Array.from({ length }, (_, index) => invoke(args[1], [undefined, index]));
          }
          const callee = node.callee;
          if (staticMode && callee.type === 'MemberExpression' && !callee.optional
            && !callee.computed && args.length === 1) {
            if (identifier(callee.property, 'split')) {
              const value = read(callee.object);
              const separator = read(args[0]);
              check(typeof value === 'string' && typeof separator === 'string');
              spendSteps(value.length + separator.length);
              const parts = value.split(separator, MAX_LIST_LENGTH + 1);
              check(parts.length <= MAX_LIST_LENGTH);
              return parts;
            }
            if (identifier(callee.property, 'includes')) {
              const value = read(callee.object);
              const search = checkedScalar(read(args[0]));
              if (typeof value === 'string') {
                check(typeof search === 'string');
                spendSteps(value.length + search.length);
                return value.includes(search);
              }
              check(Array.isArray(value) && value.length <= MAX_LIST_LENGTH);
              spendSteps(value.length);
              return value.includes(search);
            }
          }
          if (staticMode && callee.type === 'MemberExpression' && !callee.optional
            && !callee.computed && identifier(callee.property, 'toFixed') && args.length <= 1) {
            const value = read(callee.object);
            const digits = args.length ? read(args[0]) : 0;
            check(typeof value === 'number' && Number.isFinite(value)
              && Number.isInteger(digits) && digits >= 0 && digits <= 20);
            return value.toFixed(digits);
          }
          if (callee.type === 'MemberExpression' && !callee.optional && !callee.computed
            && identifier(callee.property, 'map') && args.length === 1) {
            const list = read(callee.object);
            check(Array.isArray(list) && list.length <= MAX_LIST_LENGTH);
            arrow(args[0]);
            return list.map((item, index) => invoke(args[0], [item, index, list]));
          }
          throw UNSUPPORTED;
        }
        default:
          throw UNSUPPORTED;
      }
    }

    function render(expression, bindings) {
      const children = [];
      const size = { nodes: 0, text: 0 };
      appendChild(children, evaluate(expression, bindings), size);
      totalBudget.nodes -= size.nodes;
      totalBudget.text -= size.text;
      check(totalBudget.nodes >= 0 && totalBudget.text >= 0);
      if (children.length === 1 && nodes.has(children[0])) return children[0];
      if (children.length) return { type: 'fragment', props: {}, children };
      return null;
    }

    return { evaluate, render };
  }

  function validatedOptions(control, { bindings, states, jsonRoots }, budget) {
    check(control.arguments.length === 2);
    const properties = new Map(objectProperties(control.arguments[1]));
    const state = properties.get('value');
    const onChange = properties.get('onChange');
    let name = state?.name;
    let booleanOptions;
    if (state?.type === 'ConditionalExpression') {
      name = state.test?.name;
      check(identifier(state.test, name) && typeof bindings.get(name) === 'boolean');
      const whenTrue = state.consequent;
      const whenFalse = state.alternate;
      check(whenTrue.type === 'Literal' && typeof whenTrue.value === 'string'
        && whenFalse.type === 'Literal' && typeof whenFalse.value === 'string'
        && whenTrue.value !== whenFalse.value);
      const params = arrow(onChange);
      const setterCall = onChange.body;
      check(params.length === 1 && directCall(setterCall, states.get(name))
        && setterCall.arguments.length === 1);
      const condition = setterCall.arguments[0];
      check(condition.type === 'BinaryExpression' && condition.operator === '==='
        && identifier(condition.left, params[0]) && condition.right.type === 'Literal'
        && condition.right.value === whenTrue.value);
      booleanOptions = new Map([[whenTrue.value, true], [whenFalse.value, false]]);
    } else {
      check(state?.type === 'Identifier' && identifier(onChange, states.get(name)));
    }
    check(states.has(name));
    const options = createInterpreter(null, budget, jsonRoots).evaluate(properties.get('options'), bindings);
    check(Array.isArray(options) && options.length >= 2 && options.length <= 6);
    if (booleanOptions) check(options.length === booleanOptions.size);
    const usedValues = new Set();
    const usedLabels = new Set();
    const values = options.map(option => {
      const value = option && typeof option === 'object' ? dataProperty(option, 'value') : option;
      const label = option && typeof option === 'object' ? dataProperty(option, 'label') : String(value);
      check((typeof value === 'string' || typeof value === 'number') && isScalar(value));
      check(typeof label === 'string' && label.trim() && label.length <= 200);
      check(!usedLabels.has(label) && !usedValues.has(value));
      if (booleanOptions) check(booleanOptions.has(value));
      usedLabels.add(label);
      usedValues.add(value);
      return { label, value: booleanOptions ? booleanOptions.get(value) : value };
    });
    return { name, values, staticMode: Boolean(booleanOptions) };
  }

  function extractDilComparisons(dil) {
    const comparisons = [];
    try {
      const code = dataProperty(dil, 'code');
      check(typeof code === 'string' && code.length <= MAX_SOURCE_BYTES
        && new TextEncoder().encode(code).length <= MAX_SOURCE_BYTES);
      if (typeof root.acorn?.parse !== 'function') return comparisons;
      const program = root.acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
      const astBudget = { remaining: MAX_AST_NODES };
      const evalBudget = { remaining: MAX_TOTAL_EVAL_STEPS };

      for (const statements of renderRoots(program)) {
        const returns = statements.filter(statement => statement.type === 'ReturnStatement');
        if (returns.length !== 1 || !returns[0].argument) continue;
        let environment;
        try {
          environment = rootBindings(statements, dil);
        } catch {
          continue;
        }

        for (const [container, candidate] of comparisonCandidates(returns[0].argument, astBudget)) {
          if (comparisons.length >= MAX_CARDS || evalBudget.remaining <= 0) return comparisons;
          if (candidate.controlCount !== 1) continue;
          try {
            const { bindings, jsonRoots } = environment;
            const { name, values, staticMode } = validatedOptions(candidate.control, environment, evalBudget);
            const options = values.map(({ label, value }) => {
              const scope = new Map(bindings).set(name, value);
              const node = createInterpreter(candidate.control, evalBudget, jsonRoots, staticMode)
                .evaluate(container, scope);
              return { label, nodes: [node] };
            });
            comparisons.push({ options });
          } catch {
            // A card with any unsupported option is omitted as a whole.
          }
        }
      }
    } catch {
      // Malformed or oversized payloads leave the surrounding export intact.
    }
    return comparisons;
  }

  function extractDilStaticBlocks(dil) {
    const result = { blocks: [], childCount: 0 };
    try {
      const code = dataProperty(dil, 'code');
      check(typeof code === 'string' && code.length <= MAX_SOURCE_BYTES
        && new TextEncoder().encode(code).length <= MAX_SOURCE_BYTES);
      if (typeof root.acorn?.parse !== 'function') return result;
      const program = root.acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script' });
      const roots = renderRoots(program);
      if (roots.length !== 1) return result;
      const statements = roots[0];
      const returns = statements.filter(statement => statement.type === 'ReturnStatement');
      const wrapper = returns.length === 1 ? returns[0].argument : null;
      const fragment = isFragment(wrapper);
      if (!fragment && !['svg', 'slider', 'progress', 'progress-bar', ...LAYOUT_TYPES].includes(jsxType(wrapper))) return result;
      const evalBudget = {
        remaining: MAX_TOTAL_EVAL_STEPS, nodes: MAX_STATIC_OUTPUT_NODES, text: MAX_STATIC_OUTPUT_TEXT
      };
      const { bindings, jsonRoots } = rootBindings(statements, dil, evalBudget);
      const children = fragment ? wrapper.arguments.slice(2) : [wrapper];
      check(children.length <= MAX_OUTPUT_NODES);
      result.childCount = children.length;
      for (const [index, child] of children.entries()) {
        if (evalBudget.remaining <= 0 || evalBudget.nodes <= 0 || evalBudget.text <= 0) break;
        try {
          const node = createInterpreter(null, evalBudget, jsonRoots, true).render(child, bindings);
          if (node) result.blocks.push({ index, node });
        } catch {
          // Keep the index available for matching to the existing export fallback.
        }
      }
    } catch {
      // Malformed or oversized payloads leave the surrounding export intact.
    }
    return result;
  }

  api.extractDilComparisons = extractDilComparisons;
  api.extractDilStaticBlocks = extractDilStaticBlocks;
})(globalThis);
