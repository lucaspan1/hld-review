import TurndownService from "turndown";

const turndown = new TurndownService({
  codeBlockStyle: "fenced",
  headingStyle: "atx"
});

turndown.addRule("pre", {
  filter: "pre",
  replacement(_content: string, node: Node) {
    const text = node.textContent ?? "";
    return `\n\n\`\`\`\n${text.trim()}\n\`\`\`\n\n`;
  }
});

turndown.addRule("tableCellSpacing", {
  filter: ["th", "td"],
  replacement(content: string) {
    const padded = content.trim() || " ";
    return ` ${padded} |`;
  }
});

turndown.addRule("tableRow", {
  filter: "tr",
  replacement(content: string, node: Node) {
    const cells = Array.from(node.childNodes).filter(
      (child: Node) =>
        child.nodeName.toLowerCase() === "th" || child.nodeName.toLowerCase() === "td"
    );
    if (cells.length === 0) {
      return "\n";
    }

    const isHeaderRow = cells.every((cell: Node) => cell.nodeName.toLowerCase() === "th");
    const row = `|${content}\n`;
    if (!isHeaderRow) {
      return row;
    }

    const separator = `|${cells.map(() => " --- |").join("")}\n`;
    return `${row}${separator}`;
  }
});

turndown.addRule("tableSection", {
  filter: ["table", "thead", "tbody"],
  replacement(content: string) {
    return `\n${content}\n`;
  }
});

export function htmlToMarkdown(html: string): string {
  const markdown = turndown.turndown(html);
  return markdown.replace(/\n{3,}/g, "\n\n").trim();
}
