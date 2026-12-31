"""Splits an expression in a code span into its names and strings, each with the part it plays: a member written
after its receiver, an option key, a prop of a tag, an argument, or a bare name. source_resolve.py decides what
each one links to."""
from __future__ import annotations  # `Target` is source_resolve's, which imports this file

import re
from dataclasses import dataclass

TOKEN = re.compile(r"'[^'\n]*'|\"[^\"\n]*\"|\d[\w.]*|[A-Za-z_$][\w$]*|\S")
NAME = re.compile(r"[A-Za-z_$][\w$]*")
# Words of the language and the platform: never a name weasel defines.
WORDS = frozenset(
    "null true false undefined NaN Infinity void never unknown any string number boolean object symbol bigint this "
    "new typeof keyof readonly const let var function return import export from as extends implements in of is "
    "infer type interface class enum if else for while async await default static get set "
    "Error RangeError TypeError Map Set WeakMap Array Promise Object String Number Boolean Date Math JSON Record "
    "Partial Omit Pick Readonly ReadonlyArray ReadonlyMap ReadonlySet console window document".split()
)
# What follows a name that is one piece of something longer: `text/plain`, `data-id`, `scene:<layerId>`.
GLUED = re.compile(r"[-/]|:\S")


@dataclass(slots=True)
class Tok:
    start: int
    end: int
    text: str
    role: str  # bare, key, prop, arg, member, tag, string
    recv: "Tok | None" = None  # what a member is written after
    scope: "Tok | None" = None  # the callee or tag whose options a key or prop belongs to
    target: Target | None = None
    types: tuple = ()  # the declarations a resolved name stands for, which the next member is read from
    fallback: Target | None = None  # a far declaration or a scene member, taken when nothing nearer has the name


def _callee(stack: list) -> "Tok | None":
    for bracket, name in reversed(stack):
        if bracket == "(":
            return name
    return None


def tokens(text: str) -> list[Tok]:
    """The names and strings of an expression, each with the part it plays."""
    toks: list[Tok] = []
    stack: list[tuple[str, Tok | None]] = []  # open brackets, each with the name written before it
    last: Tok | None = None  # the name just before this token, nothing between
    before = ""  # the punctuation just before this token
    tag: Tok | None = None
    prose = False
    for m in TOKEN.finditer(text):
        t = m.group()
        if t[0] in "'\"":
            toks.append(Tok(m.start(), m.end(), t, "string", scope=_callee(stack)))
            last, before = None, ""
            continue
        if not NAME.fullmatch(t):
            if t in "({[":
                stack.append((t, last if t == "(" else None))
            elif t in ")}]" and stack:
                stack.pop()
            elif t == ">" and not stack:
                tag = None
            before, last = (t, last) if t in ".?" else (t, None)
            continue
        rest = text[m.end():]
        if text[max(m.start() - 1, 0):m.start()] in tuple("-/@#:") or GLUED.match(rest):
            last, before = None, ""  # part of a path, a flag, or an id, not a name
            continue
        if before == "<" and rest[:1] == ">" and t[0].islower():
            last, before = None, ""  # a placeholder: `data:<id>.<field>`
            continue
        if last is not None and not before and last.text not in WORDS and t not in WORDS and tag is None:
            prose = True  # two names side by side: a command line or a phrase, not an expression
        after = rest.lstrip()
        follows = after.lstrip("?")[:1]
        inside = stack[-1][0] if stack else ""
        if before == "." and last is None and rest[:1] != "(":
            before = ""  # `.stories`, `.lbx`: a suffix, not a member
            continue
        if before == "." and last is not None:
            tok = Tok(m.start(), m.end(), t, "member", recv=last)
        elif before == "<" and t[0].isupper() and after[:1] in ("", " ", "/", ">") and not toks:
            tok = tag = Tok(m.start(), m.end(), t, "tag")
        elif tag is not None and not stack:
            tok = Tok(m.start(), m.end(), t, "prop", scope=tag)
        elif inside == "{" and follows in ("", ",", "}", ":") and before in ("{", ","):
            tok = Tok(m.start(), m.end(), t, "key", scope=_callee(stack))
        elif stack:
            tok = Tok(m.start(), m.end(), t, "arg")
        else:
            tok = Tok(m.start(), m.end(), t, "key" if follows == ":" or after[:1] == "?" else "bare")
        if t not in WORDS:
            toks.append(tok)
        last, before = tok, ""
    for tok in toks if prose else ():
        tok.role = "arg" if tok.role != "string" else "string"
    return toks
