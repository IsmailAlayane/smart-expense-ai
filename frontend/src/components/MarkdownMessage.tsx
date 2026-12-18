import React from "react";

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return <strong key={idx}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return <em key={idx}>{token.slice(1, -1)}</em>;
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code key={idx} className="md-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

export default function MarkdownMessage({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; content: string }[] = [];
  let listOrdered = false;

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      blocks.push(
        <ol key={`${keyPrefix}-ol`} className="md-list md-ol">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item.content)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`${keyPrefix}-ul`} className="md-list md-ul">
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item.content)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();

    if (!line) {
      flushList(`empty-${index}`);
      return;
    }

    if (line === "---" || line === "***") {
      flushList(`hr-${index}`);
      blocks.push(<hr key={`hr-${index}`} className="md-hr" />);
      return;
    }

    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      flushList(`h-${index}`);
      const level = headingMatch[1].length;
      const content = headingMatch[2];
      blocks.push(
        <div key={`h-${index}`} className={`md-heading md-h${level}`}>
          {renderInline(content)}
        </div>
      );
      return;
    }

    if (line.startsWith("> ")) {
      flushList(`bq-${index}`);
      blocks.push(
        <div key={`bq-${index}`} className="md-callout">
          {renderInline(line.slice(2))}
        </div>
      );
      return;
    }

    const ulMatch = line.match(/^(?:•|-|\*)\s+(.+)$/);
    if (ulMatch) {
      if (listItems.length > 0 && listOrdered) {
        flushList(`switch-${index}`);
      }
      listOrdered = false;
      listItems.push({ ordered: false, content: ulMatch[1] });
      return;
    }

    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listItems.length > 0 && !listOrdered) {
        flushList(`switch-${index}`);
      }
      listOrdered = true;
      listItems.push({ ordered: true, content: olMatch[1] });
      return;
    }

    flushList(`p-${index}`);

    if (line.startsWith("💡") || line.startsWith("⚠️")) {
      blocks.push(
        <div
          key={`tip-${index}`}
          className={`md-callout ${line.startsWith("⚠️") ? "warning" : "tip"}`}
        >
          {renderInline(line)}
        </div>
      );
      return;
    }

    blocks.push(
      <p key={`p-${index}`} className="md-paragraph">
        {renderInline(line)}
      </p>
    );
  });

  flushList("end");

  return <div className="md-content">{blocks}</div>;
}
