import { describe, it, expect } from 'vitest';
import { renderMarkdown } from './markdown.js';

describe('renderMarkdown', () => {
  it('renders paragraphs, inline styles and line breaks', () => {
    expect(renderMarkdown('Hello **bold** and *em* and `code`\nnext')).toBe(
      '<p>Hello <strong>bold</strong> and <em>em</em> and <code>code</code><br>next</p>'
    );
  });
  it('renders headings, lists and quotes', () => {
    const html = renderMarkdown('# Title\n- a\n- b\n\n1. one\n2. two\n\n> quoted');
    expect(html).toContain('<h3>Title</h3>');
    expect(html).toContain('<ul><li>a</li><li>b</li></ul>');
    expect(html).toContain('<ol><li>one</li><li>two</li></ol>');
    expect(html).toContain('<blockquote>quoted</blockquote>');
  });
  it('escapes HTML so scripts and handlers cannot be injected', () => {
    const html = renderMarkdown('<script>alert(1)</script> <img src=x onerror=alert(1)>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });
  it('only links safe URLs', () => {
    expect(renderMarkdown('[ok](https://example.com/a?b=1&c=2)')).toContain('href="https://example.com/a?b=1&amp;c=2"');
    expect(renderMarkdown('[bad](javascript:alert(1))')).not.toContain('<a ');
    expect(renderMarkdown('[q](https://x.com/"onmouseover="alert(1))')).not.toMatch(/onmouseover=(?!&quot;)/);
  });
  it('handles empty input', () => {
    expect(renderMarkdown('')).toBe('');
    expect(renderMarkdown(undefined)).toBe('');
  });
});
