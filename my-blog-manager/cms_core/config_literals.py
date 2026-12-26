"""Read and patch the data-only object exported by siteConfig.ts without evaluating JS."""

import ast
import json
import re

ROOT = re.compile(r'\bexport\s+const\s+siteConfig\s*=\s*\{')
TOKEN = re.compile(
    r"""(?P<skip>\s+|//[^\n]*|/\*[\s\S]*?\*/)"""
    r"""|(?P<string>"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60)"""
    r"""|(?P<name>[a-zA-Z_$][\w$]*)|(?P<number>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|.""",
)


def _literal(token):
    text = token.group()
    if text.startswith("'"):
        return ast.literal_eval(text)
    if text.startswith(chr(96)):
        return text[1:-1].replace("\\n", "\n").replace("\\\x60", "\x60")
    return json.loads(text)


def parse_config(source):
    """Return values and exact value spans. Fail closed on unsupported syntax."""
    root = ROOT.search(source)
    if not root:
        raise ValueError("未找到 siteConfig 配置对象")
    tokens = (m for m in TOKEN.finditer(source, root.end() - 1) if m.lastgroup != "skip")
    current = next(tokens)
    spans = {}

    def take(expected=None):
        nonlocal current
        if current is None or (expected and current.group() != expected):
            raise ValueError("siteConfig 格式不完整，请检查逗号、引号与括号")
        previous = current
        current = next(tokens, None)
        return previous

    def value(is_root=False):
        first = take()
        opener = first.group()
        if opener not in ("{", "["):
            return _literal(first), first.end()
        obj = opener == "{"
        closing = "}" if obj else "]"
        result = {} if obj else []
        while current and current.group() != closing:
            if obj:
                name = take()
                key = _literal(name) if name.lastgroup == "string" else name.group()
                take(":")
                if key in result or current is None:
                    raise ValueError(f"配置项重复或缺值 {key}")
                start = current.start()
                result[key], end = value()
                if is_root:
                    spans[key] = (start, end)
            else:
                result.append(value()[0])
            if current and current.group() != closing:
                take(",")
        return result, take(closing).end()

    data, _ = value(is_root=True)
    return data, spans


def patch_config(source, updates):
    """Replace from right to left so offsets and untouched comments stay valid."""
    _, spans = parse_config(source)
    changes = []
    additions = []
    for key, value in updates.items():
        if not re.fullmatch(r"[a-zA-Z_]\w*", key):
            raise ValueError("配置字段名无效")
        if key in spans:
            changes.append((*spans[key], value))
        else:
            additions.append(f"\n  {key}: {value},")
    for start, end, text in sorted(changes, reverse=True):
        source = source[:start] + text + source[end:]
    if additions:
        pos = ROOT.search(source).end()
        source = source[:pos] + "".join(additions) + source[pos:]
    parsed, _ = parse_config(source)
    return source, parsed
