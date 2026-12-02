#!/usr/bin/env node
// Injects dist/results.json into the report template -> dist/report/index.html
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(process.argv[2] || path.join(here, '..', 'dist'));
const data = fs.readFileSync(path.join(dist, 'results.json'), 'utf8');
const html = fs.readFileSync(path.join(here, 'report-template.html'), 'utf8').replace('__DATA__', () => data.replace(/</g, '\\u003c'));
fs.mkdirSync(path.join(dist, 'report'), { recursive: true });
fs.writeFileSync(path.join(dist, 'report', 'index.html'), html);
console.log('report:', path.join(dist, 'report', 'index.html'));
