<!-- codebase-memory-mcp:start -->
# Codebase Knowledge Graph (codebase-memory-mcp)

This project uses codebase-memory-mcp to maintain a knowledge graph of the codebase.
ALWAYS prefer MCP graph tools over grep/glob/file-search for code discovery.

## Priority Order
1. `search_graph` — find functions, classes, routes, variables by pattern
2. `trace_path` — trace who calls a function or what it calls
3. `get_code_snippet` — read specific function/class source code
4. `query_graph` — run Cypher queries for complex patterns
5. `get_architecture` — high-level project summary

## When to fall back to grep/glob
- Searching for string literals, error messages, config values
- Searching non-code files (Dockerfiles, shell scripts, configs)
- When MCP tools return insufficient results

## Examples
- Find a handler: `search_graph(name_pattern=".*OrderHandler.*")`
- Who calls it: `trace_path(function_name="OrderHandler", direction="inbound")`
- Read source: `get_code_snippet(qualified_name="pkg/orders.OrderHandler")`
<!-- codebase-memory-mcp:end -->

## Personal language preference

- 所有對話回覆都用廣東話（繁體中文），包括進度更新、debug 解釋同改動摘要。
- 程式碼、code comments 同開發文件用英文。
- 如果我喺當前對話指定語言，就跟嗰次要求。

## UI design rules

- Prioritize Chakra UI components and styling APIs for new or updated frontend UI. Reuse the existing design tokens and accessible component patterns.
- Prefer a platform-native toggle for a setting with exactly two states, such as On and Off. Use the setting name as the toggle label.

## 截圖 reply rule:
reply clickable markdown link