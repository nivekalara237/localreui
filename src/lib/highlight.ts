import type { Root } from 'hast'
import { createLowlight } from 'lowlight'
import type { HLJSApi, Language } from 'highlight.js'
import bashBase from 'highlight.js/lib/languages/bash'
import dockerfile from 'highlight.js/lib/languages/dockerfile'
import go from 'highlight.js/lib/languages/go'
import ini from 'highlight.js/lib/languages/ini'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import powershell from 'highlight.js/lib/languages/powershell'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'

/**
 * highlight.js colours little of a command line. This adds the command itself (start of a line,
 * or after `|`, `&&`, `||`, `;`, `sudo`) and its options (`-m`, `--changelog-file`).
 */
function bash(hljs: HLJSApi): Language {
  const base = bashBase(hljs)
  return {
    ...base,
    contains: [
      { scope: 'title', match: /(?:^|(?<=(?:[|;&]|\bsudo)\s*))[A-Za-z_./][\w./-]*(?=\s|$)/ },
      { scope: 'attr', match: /(?<=\s)--?[A-Za-z][\w-]*/ },
      ...(base.contains ?? []),
    ],
  }
}

/**
 * Syntax highlighting as a syntax tree (lowlight), rendered by React: no HTML string, so
 * publisher content cannot inject markup. Only the languages of install instructions are loaded.
 */
const lowlight = createLowlight({ bash, dockerfile, go, ini, javascript, json, powershell, python, sql, typescript, xml, yaml })
lowlight.registerAlias({
  bash: ['sh', 'shell', 'zsh', 'console', 'shellsession'],
  powershell: ['ps', 'ps1', 'pwsh'],
  yaml: ['yml'],
  dockerfile: ['docker'],
  ini: ['toml', 'properties'],
  javascript: ['js'],
  typescript: ['ts'],
  xml: ['html'],
  python: ['py'],
})

/** Untagged blocks are guessed among the languages of commands and config only. */
const AUTO = ['bash', 'powershell', 'yaml', 'json', 'sql']
const MIN_RELEVANCE = 3

export function highlight(code: string, language?: string): Root | null {
  if (language) {
    const name = language.toLowerCase()
    return lowlight.registered(name) ? lowlight.highlight(name, code) : null
  }
  const tree = lowlight.highlightAuto(code, { subset: AUTO })
  if ((tree.data?.relevance ?? 0) >= MIN_RELEVANCE) return tree
  // Install instructions are mostly commands: a block whose every line starts like one is shell.
  return looksLikeCommands(code) ? lowlight.highlight('bash', code) : null
}

const COMMAND_LINE = /^\s*(?:#.*|\$\s+.*|[A-Za-z_./][\w./-]*(?:\s.*)?)$/

function looksLikeCommands(code: string): boolean {
  const lines = code.split('\n').filter((l) => l.trim())
  // Prose has sentences: a line ending with a period, or one with a word followed by a colon, is not a command.
  return lines.length > 0 && lines.every((l) => COMMAND_LINE.test(l) && !/[.:]\s*$/.test(l.trim()))
}

/** `language-bash` (Markdown fence) → `bash`. */
export const fenceLanguage = (className?: string) => /\blanguage-([\w+-]+)/.exec(className ?? '')?.[1]
