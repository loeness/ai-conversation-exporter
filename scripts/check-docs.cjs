
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const MarkdownIt = require('markdown-it');

const repo = path.resolve(__dirname, '..');
const markdown = new MarkdownIt({html: true});
const files = [
  'README.md', 'CHANGELOG.md', 'CONTRIBUTING.md', 'SECURITY.md',
  ...fs.readdirSync(path.join(repo, 'docs'), {recursive: true})
    .filter(file => file.endsWith('.md')).map(file => path.join('docs', file))
];

function references(tokens) {
  const targets = [];
  for (const token of tokens) {
    if (token.type === 'link_open') targets.push(token.attrGet('href'));
    if (token.type === 'image') targets.push(token.attrGet('src'));
    if (token.type === 'html_block' || token.type === 'html_inline') {
      for (const match of token.content.matchAll(/\b(?:href|src)\s*=\s*(["'])(.*?)\1/g)) targets.push(match[2]);
    }
    if (token.children) targets.push(...references(token.children));
  }
  return targets;
}

const errors = [];
for (const file of files) {
  const absolute = path.join(repo, file);
  const text = fs.readFileSync(absolute, 'utf8');
  for (const ref of new Set(references(markdown.parse(text, {})))) {
    if (!ref || /^(?:#|\/\/|[a-z][a-z\d+.-]*:)/i.test(ref)) continue;
    const local = decodeURIComponent(ref.split(/[?#]/)[0]);
    const target = path.resolve(path.dirname(absolute), local);
    const relative = path.relative(repo, target);
    if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative) || !fs.existsSync(target)) {
      errors.push(file + ' → ' + ref);
    }
  }
}
if (errors.length) {
  console.error('Broken repository-relative documentation links:\n' + errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Repository-relative links verified across ' + files.length + ' documentation files.');
}
