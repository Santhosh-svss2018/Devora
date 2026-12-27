/**
 * Safe, pure-React syntax tokenizer for Rust, JS/JSX, TOML, JSON, and Markdown.
 * Avoids `dangerouslySetInnerHTML` completely.
 */
const KEYWORDS = new Set([
  'use', 'pub', 'struct', 'impl', 'fn', 'let', 'mut', 'const', 'return', 'if', 'else',
  'while', 'for', 'in', 'match', 'async', 'await', 'enum', 'mod', 'unsafe', 'as', 'self',
  'Self', 'import', 'export', 'default', 'function', 'true', 'false', 'null', 'from',
  'type', 'interface',
]);

export function highlightLine(line) {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
    return (
      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant italic">
        {line}
      </span>
    );
  }

  const tokens = line.split(/("[^"]*"|'[^']*'|`[^`]*`|\b[A-Za-z_][A-Za-z0-9_]*\b)/g);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    if (
      (tok.startsWith('"') && tok.endsWith('"')) ||
      (tok.startsWith("'") && tok.endsWith("'")) ||
      (tok.startsWith('`') && tok.endsWith('`'))
    ) {
      return (
        <span key={i} className="text-light-success dark:text-dark-success">
          {tok}
        </span>
      );
    }
    if (KEYWORDS.has(tok)) {
      return (
        <span key={i} className="text-light-primary dark:text-dark-primary font-medium">
          {tok}
        </span>
      );
    }
    if (/^[A-Z][A-Za-z0-9_]+$/.test(tok)) {
      return (
        <span key={i} className="text-light-warning dark:text-dark-warning">
          {tok}
        </span>
      );
    }
    return <span key={i}>{tok}</span>;
  });
}

export default function CodeViewer({ code }) {
  const lines = String(code || '').split('\n');
  return (
    <table className="w-full font-code text-code-md border-collapse">
      <tbody>
        {lines.map((line, idx) => (
          <tr
            key={idx}
            className="hover:bg-light-surface-secondary/60 dark:hover:bg-dark-surface-secondary/40"
          >
            <td className="w-12 px-md py-0.5 text-right select-none text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums border-r border-light-outline dark:border-dark-outline">
              {idx + 1}
            </td>
            <td className="px-lg py-0.5 whitespace-pre text-light-on-surface dark:text-dark-on-surface">
              {highlightLine(line)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
